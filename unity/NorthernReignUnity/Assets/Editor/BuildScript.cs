using UnityEditor;
using UnityEngine;

namespace NorthernReign.EditorTools
{
    /// <summary>
    /// Batchmode builds. iOS target produces an Xcode project only — final
    /// compile/sign/TestFlight upload needs macOS + Xcode (CI macos runner).
    /// Android IL2CPP needs the Android module (SDK/NDK/OpenJDK) installed.
    /// </summary>
    public static class BuildScript
    {
        static string[] Scenes => new[] { "Assets/Scenes/DeeplishSlice.unity" };

        public static void BuildAndroid()
        {
            // Batchmode on a fresh machine: External Tools prefs may have the
            // JDK path blank even when OpenJDK is installed with the editor.
            string androidPlayer = System.IO.Path.Combine(
                EditorApplication.applicationContentsPath,
                "PlaybackEngines", "AndroidPlayer");
            string jdk = System.IO.Path.Combine(androidPlayer, "OpenJDK");
            // Local VM wrapper JDK (silent IPv4 flag for Gradle daemon);
            // absent on CI/other machines, where plain OpenJDK is used.
            string wrapperJdk = System.IO.Path.Combine(
                System.Environment.GetFolderPath(
                    System.Environment.SpecialFolder.UserProfile), "nr-jdk");
            if (System.IO.File.Exists(System.IO.Path.Combine(wrapperJdk, "bin", "java")))
                jdk = wrapperJdk;
            if (System.IO.Directory.Exists(jdk))
                UnityEditor.Android.AndroidExternalToolsSettings.jdkRootPath = jdk;
            string sdk = System.IO.Path.Combine(androidPlayer, "SDK");
            if (System.IO.Directory.Exists(sdk))
                UnityEditor.Android.AndroidExternalToolsSettings.sdkRootPath = sdk;
            string ndk = System.IO.Path.Combine(androidPlayer, "NDK");
            if (System.IO.Directory.Exists(ndk))
                UnityEditor.Android.AndroidExternalToolsSettings.ndkRootPath = ndk;

            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = Scenes,
                locationPathName = "Builds/Android/NorthernReign.apk",
                target = BuildTarget.Android,
                options = BuildOptions.None,
            });
            Debug.Log("NR_UNITY_ANDROID_BUILD " + report.summary.result);
            if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
                EditorApplication.Exit(1);
        }

        public static void BuildIosXcodeProject()
        {
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = Scenes,
                locationPathName = "Builds/iOS",
                target = BuildTarget.iOS,
                options = BuildOptions.None,
            });
            Debug.Log("NR_UNITY_IOS_XCODE " + report.summary.result);
            if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
                EditorApplication.Exit(1);
        }

        public static void BuildLinux()
        {
            var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = Scenes,
                locationPathName = "Builds/Linux/NorthernReign.x86_64",
                target = BuildTarget.StandaloneLinux64,
                options = BuildOptions.None,
            });
            Debug.Log("NR_UNITY_LINUX_BUILD " + report.summary.result);
            if (report.summary.result != UnityEditor.Build.Reporting.BuildResult.Succeeded)
                EditorApplication.Exit(1);
        }
    }
}
