Pod::Spec.new do |s|
  s.name           = 'AudioFocus'
  s.version        = '1.0.0'
  s.summary        = 'Whether the player listens to something else'
  s.author         = 'Tipatip'
  s.homepage       = 'https://github.com/egekarse/A-new-dawn'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
