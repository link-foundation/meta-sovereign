import XCTest

final class DeviceFilesSmoke: XCTestCase {
    @MainActor
    func testSaveAndCancelThroughSystemPicker() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let export = app.buttons["Export test document"]
        func waitForPickerElement(_ element: XCUIElement, timeout: TimeInterval) {
            XCTAssertTrue(
                element.waitForExistence(timeout: timeout),
                String(app.debugDescription.prefix(4_000))
            )
        }
        // Files runs in a separate process. While it starts, the presenting
        // app advertises a transient "Cancel" accessibility proxy at the
        // overflow button's position. Wait for the remote navigation bar
        // and target only its buttons, never the proxy.
        let toolbar = app.navigationBars.firstMatch
        func waitForFiles() {
            waitForPickerElement(toolbar, timeout: 30)
        }
        func cancelPicker() {
            let direct = toolbar.buttons["Cancel"].firstMatch
            if direct.exists {
                direct.tap()
                return
            }
            let more = toolbar.buttons["TopOverflowBarButtonItem"].firstMatch
            waitForPickerElement(more, timeout: 5)
            more.tap()
            let menuItem = app.collectionViews.buttons["Cancel"].firstMatch
            waitForPickerElement(menuItem, timeout: 5)
            menuItem.tap()
        }
        func openExportFolder() {
            // Use the local provider's root. The simulator can show the
            // calling app's own Documents folder as empty during import,
            // even when the file exists and the parent counts one item.
            let localRoot = toolbar.descendants(matching: .any).matching(NSPredicate(
                format: "label IN %@", ["On My iPhone", "On My iPhone, Actions Menu"]
            )).firstMatch
            let insideApp = toolbar.buttons["Meta Sovereign, Actions Menu"].firstMatch
            if insideApp.waitForExistence(timeout: 3) {
                let back = toolbar.buttons.matching(NSPredicate(
                    format: "identifier IN %@ OR label == %@",
                    ["BackButton", "DOC.navBarButton.backInHistory"], "Back"
                )).firstMatch
                waitForPickerElement(back, timeout: 5)
                back.tap()
            }
            if !localRoot.waitForExistence(timeout: 3) {
                let onDevice = app.descendants(matching: .any)["On My iPhone"].firstMatch
                if !onDevice.waitForExistence(timeout: 3) {
                    let browse = app.descendants(matching: .any)["Browse"].firstMatch
                    waitForPickerElement(browse, timeout: 10)
                    browse.tap()
                }
                waitForPickerElement(onDevice, timeout: 10)
                onDevice.tap()
            }
            waitForPickerElement(localRoot, timeout: 15)
        }
        // Share the existing startup and bridge budgets. A cold WebView
        // can spend most of that time loading the fixture before the button
        // exists. The fixture only enables it once the native plugin is ready.
        let enabled = NSPredicate(format: "exists == true AND enabled == true")
        func waitForExportButton(timeout: TimeInterval = 10) {
            let expectation = XCTNSPredicateExpectation(predicate: enabled, object: export)
            XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: timeout), .completed,
                           String(app.debugDescription.prefix(4_000)))
        }
        waitForExportButton(timeout: 30)

        export.tap()
        waitForFiles()
        cancelPicker()
        waitForPickerElement(app.staticTexts["Document cancelled"], timeout: 10)
        let cancelled = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        cancelled.name = "iOS document export cancelled"
        cancelled.lifetime = .keepAlways
        add(cancelled)

        waitForExportButton()
        export.tap()

        waitForFiles()
        openExportFolder()
        let save = toolbar.buttons.matching(
            NSPredicate(format: "identifier == %@ OR label == %@", "DOCPicker.actionButton", "Save")
        ).firstMatch
        waitForPickerElement(save, timeout: 10)
        let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        screenshot.name = "iOS document export picker"
        screenshot.lifetime = .keepAlways
        add(screenshot)
        save.tap()
        XCTAssertTrue(app.staticTexts["Document saved"].waitForExistence(timeout: 15))

        func launchImportPicker(button: String) {
            let reopen = app.buttons[button]
            waitForPickerElement(reopen, timeout: 15)
            reopen.tap()
            let chooseFiles = app.descendants(matching: .any)["Choose Files"].firstMatch
            if chooseFiles.waitForExistence(timeout: 3) {
                chooseFiles.tap()
            }
            waitForFiles()
        }
        let file = app.descendants(matching: .any).matching(
            NSPredicate(
                format: "label IN %@ OR label BEGINSWITH %@",
                ["ios-picker-check", "ios-picker-check.ms-attachment"],
                "ios-picker-check,"
            )
        ).firstMatch
        func findExportedFile() -> Bool {
            if file.waitForExistence(timeout: 3) {
                return true
            }
            openExportFolder()
            return file.waitForExistence(timeout: 15)
        }
        launchImportPicker(button: "Reopen test document")
        let visibleWithTypeFilter = findExportedFile()
        if !visibleWithTypeFilter {
            let filtered = XCTAttachment(string: app.debugDescription)
            filtered.name = "Filtered import picker before unfiltered comparison"
            filtered.lifetime = .keepAlways
            add(filtered)
            cancelPicker()
            launchImportPicker(button: "Reopen without a file type filter")
            let visibleWithoutTypeFilter = findExportedFile()
            let unfiltered = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
            unfiltered.name = "Unfiltered import picker after saving the export"
            unfiltered.lifetime = .keepAlways
            add(unfiltered)
            XCTAssertTrue(visibleWithoutTypeFilter, "Neither Files picker showed the exported document")
        }
        file.tap()
        let open = app.navigationBars.buttons.matching(
            NSPredicate(
                format: "identifier == %@ OR label == %@",
                "DOC.navBarAction.com.apple.DocumentManager.action.multipleSelection",
                "Open"
            )
        ).firstMatch
        if open.waitForExistence(timeout: 3) {
            XCTAssertEqual(XCTWaiter.wait(for: [
                XCTNSPredicateExpectation(predicate: enabled, object: open)
            ], timeout: 10), .completed)
            open.tap()
        }
        let receipt = app.staticTexts["Document reopened with the expected bytes"]
        waitForPickerElement(receipt, timeout: 15)
        let reopened = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        reopened.name = "iOS document reopened with the expected bytes"
        reopened.lifetime = .keepAlways
        add(reopened)
        XCTAssertTrue(visibleWithTypeFilter, "Only the unfiltered Files picker reopened the expected bytes")
    }
}
