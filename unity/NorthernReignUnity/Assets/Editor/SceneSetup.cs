using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using NorthernReign;

namespace NorthernReign.EditorTools
{
    /// <summary>
    /// Creates Assets/Scenes/DeeplishSlice.unity with camera + Bootstrap,
    /// registers it in Build Settings, sets player identity. Run headless:
    /// Unity -batchmode -nographics -projectPath . -executeMethod
    /// NorthernReign.EditorTools.SceneSetup.CreateSliceScene -quit
    /// </summary>
    public static class SceneSetup
    {
        public static void CreateSliceScene()
        {
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            var camGo = new GameObject("Main Camera", typeof(Camera), typeof(AudioListener));
            camGo.tag = "MainCamera";
            camGo.transform.position = new Vector3(2.5f, 34f, -10f);

            var boot = new GameObject("Bootstrap");
            boot.AddComponent<Bootstrap>();

            System.IO.Directory.CreateDirectory("Assets/Scenes");
            EditorSceneManager.SaveScene(scene, "Assets/Scenes/DeeplishSlice.unity");

            EditorBuildSettings.scenes = new[]
            {
                new EditorBuildSettingsScene("Assets/Scenes/DeeplishSlice.unity", true),
            };

            PlayerSettings.companyName = "RanaGames";
            PlayerSettings.productName = "Northern Reign";
            PlayerSettings.SetApplicationIdentifier(
                UnityEditor.Build.NamedBuildTarget.Android, "com.ranagames.northernreign");
            PlayerSettings.SetApplicationIdentifier(
                UnityEditor.Build.NamedBuildTarget.iOS, "com.ranagames.northernreign");
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
            // IL2CPP is mandatory on iOS and required for 64-bit Android.
            PlayerSettings.SetScriptingBackend(
                UnityEditor.Build.NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.SetScriptingBackend(
                UnityEditor.Build.NamedBuildTarget.iOS, ScriptingImplementation.IL2CPP);
            AssetDatabase.SaveAssets();
            Debug.Log("NR_UNITY_SCENE_OK DeeplishSlice created");
        }
    }
}
