import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const startMarker = '// BEGIN META SOVEREIGN NEARBY SERVERS';
const endMarker = '// END META SOVEREIGN NEARBY SERVERS';
const service = '<string>_meta-sovereign._tcp</string>';

const bridgeView = (source, plugin) => {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker);
  const controller = start === -1 ? source : source.slice(0, start);
  const changed = controller.replace(
    /^([\t ]*)CAPBridgeViewController\(\)[\t ]*$/m,
    '$1NearbyServersViewController()'
  );
  if (!changed.includes('NearbyServersViewController()')) {
    return null;
  }
  if ((start === -1 && end !== -1) || (start !== -1 && end < start)) {
    throw new Error(
      'Missing nearby server discovery marker in CapacitorView.swift'
    );
  }
  const tail = end === -1 ? '\n' : source.slice(end + endMarker.length);
  return `${changed.trimEnd()}\n\n${startMarker}\n${plugin.trimEnd()}\n${endMarker}${tail}`;
};

export const installIosNearbyServers = async (directory) => {
  const viewPath = path.join(directory, 'App', 'App', 'CapacitorView.swift');
  const plistPath = path.join(directory, 'App', 'App', 'Info.plist');
  const view = await readFile(viewPath, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  });
  if (view === null) {
    return false;
  }
  const plugins = await Promise.all(
    ['NearbyServers.swift', 'DeviceFiles.swift'].map((file) =>
      readFile(new URL(`../mobile-build/${file}`, import.meta.url), 'utf8')
    )
  );
  const updatedView = bridgeView(view, plugins.join('\n'));
  if (!updatedView) {
    return false;
  }
  const plist = await readFile(plistPath, 'utf8');
  const bonjourKey = '<key>NSBonjourServices</key>';
  const bonjourArray =
    /(<key>NSBonjourServices<\/key>\s*<array>)([\s\S]*?)(<\/array>)/;
  const description =
    '<key>NSLocalNetworkUsageDescription</key>\n\t<string>Find nearby Meta Sovereign servers when you search in Settings.</string>';
  const rootEnd = /<\/dict>(\s*<\/plist>)/;
  let updatedPlist = plist;
  if (!rootEnd.test(plist)) {
    throw new Error('Cannot configure nearby server discovery in Info.plist');
  }
  if (!plist.includes('<key>NSLocalNetworkUsageDescription</key>')) {
    updatedPlist = updatedPlist.replace(rootEnd, `\t${description}\n</dict>$1`);
  }
  if (plist.includes(bonjourKey)) {
    if (!bonjourArray.test(plist)) {
      throw new Error('NSBonjourServices must be an array in Info.plist');
    }
    updatedPlist = updatedPlist.replace(
      bonjourArray,
      (array, open, members, close) =>
        members.includes(service)
          ? array
          : `${open}\n\t\t${service}${members}${close}`
    );
  } else {
    updatedPlist = updatedPlist.replace(
      rootEnd,
      `\t${bonjourKey}\n\t<array>\n\t\t${service}\n\t</array>\n</dict>$1`
    );
  }
  await Promise.all([
    writeFile(viewPath, updatedView),
    writeFile(plistPath, updatedPlist),
  ]);
  return true;
};
