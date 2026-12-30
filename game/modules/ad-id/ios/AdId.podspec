Pod::Spec.new do |s|
  s.name           = 'AdId'
  s.version        = '1.0.0'
  s.summary        = 'Turns off the id that AdMob makes up for each player'
  s.author         = 'Tipatip'
  s.homepage       = 'https://github.com/egekarse/A-new-dawn'
  s.license        = 'UNLICENSED'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  # The version is the one react-native-google-mobile-ads asks for.
  s.dependency 'Google-Mobile-Ads-SDK'
  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
