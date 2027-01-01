# Fabrique le petit projet Xcode du doigt d'essai (voir `Passage.m`),
# ou celui qu'on lui donne en second.
# Un projet à part : rien n'entre dans celui de l'app.
require 'xcodeproj'

dest = ARGV.fetch(0)
projet = Xcodeproj::Project.new(File.join(dest, 'Doigt.xcodeproj'))
cible = projet.new_target(:ui_test_bundle, 'Doigt', :ios, '16.0')
cible.add_file_references([projet.main_group.new_file(ARGV[1] || File.expand_path('Passage.m', __dir__))])
cible.build_configurations.each do |c|
  c.build_settings.merge!(
    'PRODUCT_BUNDLE_IDENTIFIER' => 'essai.passage.doigt',
    'PRODUCT_NAME' => 'Doigt',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'USES_XCTRUNNER' => 'YES',
    'CODE_SIGN_IDENTITY' => '-',
    'CODE_SIGN_STYLE' => 'Manual',
    'TARGETED_DEVICE_FAMILY' => '1',
    'CLANG_ENABLE_OBJC_ARC' => 'YES',
    'CLANG_ENABLE_MODULES' => 'YES',
    'HEADER_SEARCH_PATHS' => __dir__,
  )
end
projet.save
plan = Xcodeproj::XCScheme.new
plan.add_test_target(cible)
plan.save_as(projet.path, 'Doigt', true)
