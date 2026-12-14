using System.IO;
using System.Threading.Tasks;
using UnityEngine;
using GLTFast;

namespace NorthernReign
{
    /// <summary>
    /// Loads existing cast GLBs (you/Chiko/Sunny/roadman LOD2, ~1.1-1.3 MB
    /// each) from StreamingAssets/cast/ via glTFast at runtime. Editor-import
    /// is preferred for shipped builds (PORT-MAP); runtime load proves the
    /// assets survive the engine change before any re-rigging money is spent.
    /// Fallback capsule stays if a file is missing — never a white screen.
    /// NOTE: glTFast shaders must be in the build (Project Settings >
    /// Graphics > Always Included Shaders) or models render magenta.
    /// </summary>
    public class CastModelLoader : MonoBehaviour
    {
        public string GlbFileName = "you-lod.glb";
        public float TargetHeight = 1.78f;

        async void Start()
        {
            string path = Path.Combine(Application.streamingAssetsPath, "cast", GlbFileName);
            string uri = path.Contains("://") ? path : "file://" + path;
            try
            {
                var gltf = new GltfImport();
                bool ok = await gltf.Load(uri);
                if (!ok)
                {
                    Debug.LogWarning($"CastModelLoader: load failed {GlbFileName}, keeping fallback");
                    return;
                }
                var holder = new GameObject("CastModel_" + GlbFileName);
                holder.transform.SetParent(transform, false);
                bool inst = await gltf.InstantiateMainSceneAsync(holder.transform);
                if (!inst) { Destroy(holder); return; }
                NormaliseHeight(holder);
                // Hide fallback capsule body only after model is in
                var fallback = transform.Find("FallbackBody");
                if (fallback != null) fallback.gameObject.SetActive(false);
            }
            catch (System.Exception e)
            {
                Debug.LogWarning("CastModelLoader exception (fallback kept): " + e.Message);
            }
        }

        void NormaliseHeight(GameObject holder)
        {
            var renderers = holder.GetComponentsInChildren<Renderer>();
            if (renderers.Length == 0) return;
            Bounds b = renderers[0].bounds;
            foreach (var r in renderers) b.Encapsulate(r.bounds);
            if (b.size.y <= 0.01f) return;
            float s = TargetHeight / b.size.y;
            holder.transform.localScale *= s;
            // Re-ground: shift so feet sit at parent origin
            float feetOffset = (b.min.y - transform.position.y) * s;
            holder.transform.localPosition -= new Vector3(0, feetOffset, 0);
        }
    }
}
