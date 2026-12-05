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
        func openExportFolder() {
            let appFolder = app.staticTexts["Meta Sovereign"].firstMatch
            if !appFolder.waitForExistence(timeout: 3) {
                let onDevice = app.staticTexts["On My iPhone"].firstMatch
                if !onDevice.waitForExistence(timeout: 3) {
                    let browse = app.buttons["Browse"].firstMatch
                    waitForPickerElement(browse, timeout: 10)
                    browse.tap()
                }
                waitForPickerElement(onDevice, timeout: 10)
                onDevice.tap()
            }
            waitForPickerElement(appFolder, timeout: 15)
            appFolder.tap()
        }
        waitForPickerElement(export, timeout: 20)
        let enabled = NSPredicate(format: "enabled == true")
        func waitForExportButton() {
            let expectation = XCTNSPredicateExpectation(predicate: enabled, object: export)
            XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: 10), .completed)
        }
        waitForExportButton()

        export.tap()
        let cancel = app.buttons["Cancel"].firstMatch
        waitForPickerElement(cancel, timeout: 15)
        cancel.tap()
        XCTAssertTrue(app.staticTexts["Document cancelled"].waitForExistence(timeout: 10))

        waitForExportButton()
        export.tap()

        openExportFolder()

        let save = app.buttons["Save"].firstMatch
        waitForPickerElement(save, timeout: 10)
        let screenshot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        screenshot.name = "iOS document export picker"
        screenshot.lifetime = .keepAlways
        add(screenshot)
        save.tap()
        XCTAssertTrue(app.staticTexts["Document saved"].waitForExistence(timeout: 15))

        app.buttons["Reopen test document"].tap()
        let chooseFiles = app.buttons["Choose Files"].firstMatch
        if chooseFiles.waitForExistence(timeout: 3) {
            chooseFiles.tap()
        }
        let file = app.staticTexts.matching(
            NSPredicate(format: "label IN %@", ["ios-picker-check", "ios-picker-check.ms-attachment"])
        ).firstMatch
        if !file.waitForExistence(timeout: 3) {
            openExportFolder()
        }
        waitForPickerElement(file, timeout: 15)
        file.tap()
        let receipt = app.staticTexts["Document reopened with the expected bytes"]
        waitForPickerElement(receipt, timeout: 15)
    }
}
