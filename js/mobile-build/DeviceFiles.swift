import Capacitor
import UIKit

@objc(DeviceFilesPlugin)
final class DeviceFilesPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "DeviceFilesPlugin"
    let jsName = "MetaSovereignDeviceFiles"
    let pluginMethods: [CAPPluginMethod] = ["begin", "append", "save", "discard"].compactMap {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private static let maximumBytes = 64 * 1024 * 1024 + 2048
    private static let chunkBytes = 128 * 1024
    private let files = FileManager.default
    private var active: Export?
    private var saving: CAPPluginCall?

    private final class Export {
        let id = UUID().uuidString
        let file: URL
        let size: Int
        var written = 0

        init(file: URL, size: Int) {
            self.file = file
            self.size = size
        }
    }

    @objc func begin(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.active == nil, let size = call.getInt("size"),
                  (0...Self.maximumBytes).contains(size), let name = call.getString("name"),
                  !name.isEmpty, name.utf8.count <= 255, name != ".", name != "..",
                  !name.contains("/"), !name.contains("\\"),
                  !name.unicodeScalars.contains(where: { $0.value < 32 || (127...159).contains($0.value) }),
                  let cache = self.files.urls(for: .cachesDirectory, in: .userDomainMask).first
            else {
                call.reject("Cannot start document export")
                return
            }
            let folder = cache.appendingPathComponent("pending-device-export", isDirectory: true)
            let file = folder.appendingPathComponent(name, isDirectory: false)
            do {
                if self.files.fileExists(atPath: folder.path) {
                    try self.files.removeItem(at: folder)
                }
                try self.files.createDirectory(at: folder, withIntermediateDirectories: false)
                guard self.files.createFile(atPath: file.path, contents: nil) else {
                    try self.files.removeItem(at: folder)
                    call.reject("Cannot stage document export")
                    return
                }
                let export = Export(file: file, size: size)
                self.active = export
                call.resolve(["id": export.id])
            } catch {
                call.reject("Cannot stage document export")
            }
        }
    }

    @objc func append(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let export = self.matchingExport(call), self.saving == nil,
                  let data = call.getString("data"),
                  data.utf8.count <= ((Self.chunkBytes + 2) / 3) * 4,
                  let bytes = Data(base64Encoded: data), !bytes.isEmpty,
                  bytes.count <= Self.chunkBytes, bytes.count <= export.size - export.written
            else {
                call.reject("Invalid document chunk")
                return
            }
            do {
                let handle = try FileHandle(forWritingTo: export.file)
                defer { try? handle.close() }
                try handle.seekToEnd()
                try handle.write(contentsOf: bytes)
                export.written += bytes.count
                call.resolve()
            } catch {
                self.clearExport()
                call.reject("Cannot stage document chunk")
            }
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let export = self.matchingExport(call), self.saving == nil,
                  export.written == export.size else {
                call.reject("Document export is incomplete")
                return
            }
            guard let controller = self.bridge?.viewController,
                  controller.viewIfLoaded?.window != nil,
                  controller.presentedViewController == nil else {
                call.reject("Cannot open the document picker")
                return
            }
            let picker = UIDocumentPickerViewController(forExporting: [export.file], asCopy: true)
            picker.delegate = self
            self.saving = call
            controller.present(picker, animated: true)
        }
    }

    @objc func discard(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.matchingExport(call) != nil && self.saving == nil {
                self.clearExport()
            }
            call.resolve()
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        finishSave(saved: !urls.isEmpty)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finishSave(saved: false)
    }

    private func matchingExport(_ call: CAPPluginCall) -> Export? {
        guard let export = active, export.id == call.getString("id") else { return nil }
        return export
    }

    private func finishSave(saved: Bool) {
        let call = saving
        saving = nil
        clearExport()
        call?.resolve(["saved": saved])
    }

    private func clearExport() {
        if let file = active?.file {
            try? files.removeItem(at: file.deletingLastPathComponent())
        }
        active = nil
    }
}
