import Capacitor
import Network

final class NearbyServersViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(NearbyServersPlugin())
        bridge?.registerPluginInstance(DeviceFilesPlugin())
    }
}

@objc(NearbyServersPlugin)
final class NearbyServersPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "NearbyServersPlugin"
    let jsName = "MetaSovereignNearbyServers"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "browse", returnType: CAPPluginReturnPromise)
    ].compactMap { $0 }

    private var browser: NWBrowser?
    private var activeCall: CAPPluginCall?
    private var deadline: DispatchWorkItem?

    @objc func browse(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.startBrowse(call) }
    }

    private func startBrowse(_ call: CAPPluginCall) {
        guard browser == nil else {
            call.reject("A nearby server search is already running")
            return
        }

        let parameters = NWParameters.tcp
        let search = NWBrowser(
            for: .bonjourWithTXTRecord(type: "_meta-sovereign._tcp", domain: "local."),
            using: parameters
        )
        browser = search
        activeCall = call
        search.stateUpdateHandler = { [weak self, weak search] state in
            guard let self, let search, self.browser === search else { return }
            if case .failed = state {
                self.finishBrowse(nil)
            }
        }
        let timeout = DispatchWorkItem { [weak self, weak search] in
            guard let self, let search, self.browser === search else { return }
            guard case .ready = search.state else {
                self.finishBrowse(nil)
                return
            }
            let origins = search.browseResults.lazy.compactMap { result -> String? in
                guard case .bonjour(let record) = result.metadata else { return nil }
                return record.dictionary["origin"]
            }
            self.finishBrowse(Array(origins.prefix(32)))
        }
        deadline = timeout
        search.start(queue: .main)
        DispatchQueue.main.asyncAfter(deadline: .now() + .seconds(5), execute: timeout)
    }

    private func finishBrowse(_ origins: [String]?) {
        let call = activeCall
        activeCall = nil
        deadline?.cancel()
        deadline = nil
        browser?.stateUpdateHandler = nil
        browser?.cancel()
        browser = nil
        if let origins {
            call?.resolve(["origins": origins])
        } else {
            call?.reject("Nearby server search is unavailable")
        }
    }
}
