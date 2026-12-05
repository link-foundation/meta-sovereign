package com.getcapacitor.myapp;

import android.content.Context;
import android.content.pm.PackageManager;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.LinkedHashSet;
import java.util.Set;

@CapacitorPlugin(
    name = "MetaSovereignNearbyServers",
    permissions = @Permission(alias = "localNetwork", strings = NearbyServersPlugin.LOCAL_NETWORK)
)
public final class NearbyServersPlugin extends Plugin {
    static final String LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK";
    private static final String SERVICE_TYPE = "_meta-sovereign._tcp";
    private static final int MAX_SERVICES = 32;
    private static final long SEARCH_MILLIS = 5000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private PluginCall activeCall;
    private Search search;

    @PluginMethod
    public void browse(PluginCall call) {
        main.post(() -> {
            if (activeCall != null) {
                call.reject("A nearby server search is already running");
                return;
            }
            activeCall = call;
            if (requiresPermission() && !hasPermission()) {
                requestPermissionForAlias("localNetwork", call, "localNetworkPermission");
                return;
            }
            startSearch();
        });
    }

    private boolean requiresPermission() {
        return Build.VERSION.SDK_INT >= 37 && getContext().getApplicationInfo().targetSdkVersion >= 37;
    }

    private boolean hasPermission() {
        return getContext().checkSelfPermission(LOCAL_NETWORK) == PackageManager.PERMISSION_GRANTED;
    }

    @PermissionCallback
    private void localNetworkPermission(PluginCall call) {
        main.post(() -> {
            if (activeCall != call) return;
            if (hasPermission()) {
                startSearch();
            } else {
                finish(false);
            }
        });
    }

    private void startSearch() {
        NsdManager manager = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
        if (manager == null) {
            finish(false);
            return;
        }
        search = new Search(manager);
        search.start();
    }

    private void finish(boolean success) {
        Search current = search;
        PluginCall call = activeCall;
        search = null;
        activeCall = null;
        if (current != null) current.cancel();
        if (call == null) return;
        if (!success || current == null) {
            call.reject("Nearby server search is unavailable");
            return;
        }
        JSArray origins = new JSArray();
        for (String origin : current.origins) origins.put(origin);
        call.resolve(new JSObject().put("origins", origins));
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> finish(false));
    }

    private final class Search implements NsdManager.DiscoveryListener {
        private final NsdManager manager;
        private final Set<String> names = new LinkedHashSet<>();
        private final Set<String> origins = new LinkedHashSet<>();
        private final ArrayDeque<NsdServiceInfo> pending = new ArrayDeque<>();
        private boolean discoveryRequested;
        private boolean discoveryStarted;
        private boolean resolving;
        private final Runnable deadline = () -> finish(discoveryStarted);

        Search(NsdManager manager) {
            this.manager = manager;
        }

        void start() {
            try {
                manager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, this);
                discoveryRequested = true;
                main.postDelayed(deadline, SEARCH_MILLIS);
            } catch (IllegalArgumentException | SecurityException error) {
                finish(false);
            }
        }

        void cancel() {
            main.removeCallbacks(deadline);
            pending.clear();
            if (!discoveryRequested) return;
            try {
                manager.stopServiceDiscovery(this);
            } catch (IllegalArgumentException | SecurityException ignored) {
                // A failed or revoked discovery may already be stopped.
            }
        }

        @Override
        public void onDiscoveryStarted(String type) {
            main.post(() -> {
                if (search == this) discoveryStarted = true;
            });
        }

        @Override
        public void onStartDiscoveryFailed(String type, int error) {
            main.post(() -> {
                if (search == this) finish(false);
            });
        }

        @Override
        public void onStopDiscoveryFailed(String type, int error) {}

        @Override
        public void onDiscoveryStopped(String type) {
            main.post(() -> {
                if (search == this) finish(false);
            });
        }

        @Override
        public void onServiceFound(NsdServiceInfo service) {
            main.post(() -> {
                if (search != this || names.size() >= MAX_SERVICES) return;
                if (!names.add(service.getServiceName())) return;
                pending.addLast(service);
                resolveNext();
            });
        }

        @Override
        public void onServiceLost(NsdServiceInfo service) {}

        @SuppressWarnings("deprecation")  // Supports Android 8 through 13 as well as newer devices.
        private void resolveNext() {
            if (search != this || resolving || pending.isEmpty()) return;
            resolving = true;
            try {
                manager.resolveService(pending.removeFirst(), new NsdManager.ResolveListener() {
                    @Override
                    public void onServiceResolved(NsdServiceInfo service) {
                        main.post(() -> receive(service.getAttributes().get("origin")));
                    }

                    @Override
                    public void onResolveFailed(NsdServiceInfo service, int code) {
                        main.post(() -> receive(null));
                    }
                });
            } catch (IllegalArgumentException | SecurityException error) {
                finish(false);
            }
        }

        private void receive(byte[] value) {
            if (search != this) return;
            if (value != null && value.length > 0) {
                origins.add(new String(value, StandardCharsets.UTF_8));
            }
            resolving = false;
            resolveNext();
        }
    }
}
