require 'fileutils'
require 'xcodeproj'

project_path = File.join(ARGV.fetch(0), 'App.xcodeproj')
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |target| target.product_type == 'com.apple.product-type.application' }
abort 'Expected the generated Capacitor app target' unless app

name = 'DeviceFilesSmoke'
abort "Already prepared #{name}" if project.targets.any? { |target| target.name == name }

target = project.new_target(:ui_test_bundle, name, :ios, app.deployment_target, nil, :swift)
target.add_dependency(app)
target.build_configurations.each do |configuration|
  configuration.build_settings.merge!(
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'PRODUCT_BUNDLE_IDENTIFIER' => 'foundation.link.meta.sovereign.device-files-smoke',
    'PRODUCT_NAME' => name,
    'SWIFT_VERSION' => '5.0',
    'TEST_TARGET_NAME' => app.name
  )
end
project.root_object.attributes.fetch('TargetAttributes')[target.uuid] = { 'TestTargetID' => app.uuid }
test_source = 'DeviceFilesSmoke.swift'
FileUtils.cp(File.join(__dir__, test_source), File.join(File.dirname(project_path), test_source))
target.add_file_references([project.main_group.new_file(test_source)])
project.save

scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(app, target, launch_target: true)
scheme.save_as(project_path, name, true)
