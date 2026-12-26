// The watch app for people with an Android phone: Wear OS, which Samsung's watches run since the Galaxy Watch4, and
// Google's too. `pnpm wear` builds it and puts it on the watch that is connected.
import groovy.json.JsonSlurper
import java.util.Properties

buildscript { dependencies { classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.3.21") } }
plugins {
  id("com.android.application") version "9.2.1"
  id("org.jetbrains.kotlin.plugin.compose") version "2.3.21"
  id("org.jetbrains.kotlin.plugin.serialization") version "2.3.21"
}

// The watch and the phone find each other only with the same package and the same key.
val expo = (JsonSlurper().parse(file("../mobile/app.json")) as Map<*, *>)["expo"] as Map<*, *>
val phoneKey = file("../mobile/android/app/debug.keystore")
val mine = Properties().apply { file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use(::load) }

android {
  namespace = "com.walberh96.rankborn"
  compileSdk = 37
  defaultConfig {
    applicationId = (expo["android"] as Map<*, *>)["package"] as String
    minSdk = 30 // Wear OS 3, the first of the Galaxy Watch4
    targetSdk = 36
    // Google Play takes the phone's and the watch's as one app, and no two of its builds may share a number.
    versionCode = 300_000_001
    versionName = expo["version"] as String
  }
  signingConfigs {
    if (phoneKey.exists()) getByName("debug") { storeFile = phoneKey }
    if (mine.isNotEmpty()) create("upload") {
      storeFile = file(mine.getProperty("storeFile"))
      storePassword = mine.getProperty("storePassword")
      keyAlias = mine.getProperty("keyAlias")
      keyPassword = mine.getProperty("keyPassword")
    }
  }
  buildTypes {
    release {
      isMinifyEnabled = true
      isShrinkResources = true
      proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
      signingConfig = signingConfigs.findByName("upload") ?: signingConfigs.getByName("debug")
    }
  }
  buildFeatures { compose = true }
  compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
  lint {
    warningsAsErrors = true
    // A newer version of something is no fault of the code.
    disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion", "OldTargetApi")
  }
}

dependencies {
  implementation("androidx.activity:activity-compose:1.13.1")
  implementation("androidx.core:core-ktx:1.20.0")
  implementation("androidx.core:core-splashscreen:1.2.0")
  implementation("androidx.wear.compose:compose-material3:1.7.2")
  implementation("androidx.wear.compose:compose-foundation:1.7.2")
  implementation("androidx.wear.compose:compose-navigation:1.7.2")
  implementation("androidx.wear.tiles:tiles:1.6.2")
  implementation("androidx.wear.protolayout:protolayout-material3:1.4.2")
  implementation("androidx.wear.watchface:watchface-complications-data-source-ktx:1.3.0")
  implementation("androidx.wear:wear:1.4.0")
  implementation("androidx.wear:wear-ongoing:1.1.1")
  implementation("androidx.wear:wear-remote-interactions:1.2.0")
  implementation("androidx.concurrent:concurrent-futures-ktx:1.3.0")
  implementation("com.google.android.gms:play-services-wearable:20.0.1")
  implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.11.0")
  implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.10.0")
  testImplementation("junit:junit:4.13.2")
}
