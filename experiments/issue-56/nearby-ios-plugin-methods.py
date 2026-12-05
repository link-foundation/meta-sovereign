"""Type-check the browse method registration against the Capacitor 9 signature."""

import re
import subprocess
import sys
import tempfile
from pathlib import Path

source = Path(sys.argv[1]).read_text()
registration = re.search(
    r"    let pluginMethods[^\n]*\n[^\n]*\n[^\n]*", source
).group()
fixture = '''\
struct CAPPluginMethod {
    let name: String
    init?(name: String, returnType: String) {
        guard returnType == "promise" else { return nil }
        self.name = name
    }
}
let CAPPluginReturnPromise = "promise"
protocol CAPBridgedPlugin {
    var pluginMethods: [CAPPluginMethod] { get }
}
struct NearbyServersPlugin: CAPBridgedPlugin {
__REGISTRATION__
}
precondition(NearbyServersPlugin().pluginMethods.map(\\.name) == ["browse"])
'''.replace("__REGISTRATION__", registration)

with tempfile.TemporaryDirectory(prefix="nearby-ios-") as directory:
    swift = Path(directory) / "main.swift"
    swift.write_text(fixture)
    subprocess.run(["swift", str(swift)], check=True)
    print("The nonoptional method array registers browse as a promise.")
