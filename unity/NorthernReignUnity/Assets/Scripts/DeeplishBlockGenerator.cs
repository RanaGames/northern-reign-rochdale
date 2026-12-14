using UnityEngine;

namespace NorthernReign
{
    /// <summary>
    /// Procedural Deeplish block: northern terrace rows flanking two crossing
    /// streets (Milkstone Rd x Tweedale St flavour), pavements, lamps, a corner
    /// shop. Deterministic seed so every build/phone sees the same street.
    /// Mirrors the web RT93 kit parameters (house width/depth/storeys/palette);
    /// full district data ports from the web anchor/registry later.
    /// </summary>
    public class DeeplishBlockGenerator : MonoBehaviour
    {
        public int Seed = 401;
        public int HousesPerRow = 14;
        public float HouseWidth = 5.2f;
        public float HouseDepth = 8f;
        public float StoreyHeight = 2.9f;

        static readonly Color[] BrickPalette =
        {
            new Color(0.55f, 0.30f, 0.22f), // red brick
            new Color(0.62f, 0.38f, 0.26f),
            new Color(0.48f, 0.27f, 0.20f),
            new Color(0.70f, 0.55f, 0.38f), // stone
            new Color(0.58f, 0.50f, 0.42f), // rendered
            new Color(0.42f, 0.24f, 0.18f), // dark Accrington
        };
        static readonly Color[] DoorPalette =
        {
            new Color(0.10f, 0.10f, 0.12f), new Color(0.55f, 0.08f, 0.08f),
            new Color(0.08f, 0.25f, 0.35f), new Color(0.10f, 0.35f, 0.18f),
            new Color(0.85f, 0.85f, 0.82f),
        };

        Material _matCache;
        Material Mat(Color c)
        {
            var m = new Material(Shader.Find("Standard")) { color = c };
            m.SetFloat("_Glossiness", 0.05f);
            return m;
        }

        GameObject Box(Transform parent, string name, Vector3 pos, Vector3 scale, Color c, bool collider = true)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = scale;
            go.GetComponent<MeshRenderer>().sharedMaterial = Mat(c);
            if (!collider) Destroy(go.GetComponent<BoxCollider>());
            return go;
        }

        public void Generate()
        {
            var rng = new System.Random(Seed);
            var root = new GameObject("DeeplishBlock").transform;
            root.SetParent(transform, false);

            // Ground + roads (cross junction at origin)
            Box(root, "Ground", new Vector3(0, -0.55f, 0), new Vector3(220, 1, 220),
                new Color(0.32f, 0.36f, 0.30f), false);
            Box(root, "MilkstoneRd", new Vector3(0, 0.01f, 0), new Vector3(220, 0.04f, 7.3f),
                new Color(0.16f, 0.16f, 0.17f), false);
            Box(root, "TweedaleSt", new Vector3(0, 0.012f, 0), new Vector3(6.4f, 0.04f, 220),
                new Color(0.17f, 0.17f, 0.18f), false);
            // Centre dashes
            for (float x = -100; x < 100; x += 6f)
                if (Mathf.Abs(x) > 6f)
                    Box(root, "Dash", new Vector3(x, 0.045f, 0), new Vector3(2.4f, 0.01f, 0.15f),
                        new Color(0.85f, 0.85f, 0.8f), false);

            // Terrace rows: both sides of Milkstone, offset past junction
            BuildRow(root, rng, new Vector3(-8f, 0, 9.5f), Vector3.left, 180f);
            BuildRow(root, rng, new Vector3(8f, 0, 9.5f), Vector3.right, 180f);
            BuildRow(root, rng, new Vector3(-8f, 0, -9.5f), Vector3.left, 0f);
            BuildRow(root, rng, new Vector3(8f, 0, -9.5f), Vector3.right, 0f);
            // Back streets rows along Tweedale
            BuildRow(root, rng, new Vector3(9.5f, 0, 14f), Vector3.forward, -90f, 8);
            BuildRow(root, rng, new Vector3(-9.5f, 0, -14f), Vector3.back, 90f, 8);

            // Lamps
            for (float x = -60; x <= 60; x += 20f)
            {
                if (Mathf.Abs(x) < 8f) continue;
                Lamp(root, new Vector3(x, 0, 4.6f));
                Lamp(root, new Vector3(x + 10f, 0, -4.6f));
            }
            // Corner shop (Fareed's flavour) NE corner of junction
            Shop(root, new Vector3(11f, 0, 11f));
        }

        void BuildRow(Transform root, System.Random rng, Vector3 start, Vector3 dir, float facingYaw, int count = -1)
        {
            if (count < 0) count = HousesPerRow;
            for (int i = 0; i < count; i++)
            {
                Vector3 centre = start + dir * (i * HouseWidth + HouseWidth * 0.5f);
                var house = new GameObject($"Terrace_{start.x:0}_{start.z:0}_{i}").transform;
                house.SetParent(root, false);
                house.position = centre;
                house.rotation = Quaternion.Euler(0, facingYaw, 0);

                int storeys = rng.Next(2, 4); // 2-3
                float h = storeys * StoreyHeight;
                Color brick = BrickPalette[rng.Next(BrickPalette.Length)];
                Box(house, "Body", new Vector3(0, h / 2f, 0),
                    new Vector3(HouseWidth, h, HouseDepth), brick);
                // Pitched roof: two slabs
                float roofY = h + 1.1f;
                var r1 = Box(house, "RoofF", new Vector3(0, roofY, -HouseDepth * 0.22f),
                    new Vector3(HouseWidth + 0.3f, 0.18f, HouseDepth * 0.62f),
                    new Color(0.23f, 0.22f, 0.24f), false);
                r1.transform.localRotation = Quaternion.Euler(38f, 0, 0);
                var r2 = Box(house, "RoofB", new Vector3(0, roofY, HouseDepth * 0.22f),
                    new Vector3(HouseWidth + 0.3f, 0.18f, HouseDepth * 0.62f),
                    new Color(0.25f, 0.24f, 0.26f), false);
                r2.transform.localRotation = Quaternion.Euler(-38f, 0, 0);
                // Chimney
                Box(house, "Chimney", new Vector3(HouseWidth * 0.32f, h + 2.0f, 0),
                    new Vector3(0.7f, 1.6f, 0.7f), brick, false);
                // Door + windows on front face (+Z local after yaw)
                float front = HouseDepth / 2f + 0.03f;
                Box(house, "Door", new Vector3(-HouseWidth * 0.25f, 1.05f, front),
                    new Vector3(0.95f, 2.1f, 0.08f), DoorPalette[rng.Next(DoorPalette.Length)], false);
                for (int s = 0; s < storeys; s++)
                {
                    float wy = 1.7f + s * StoreyHeight;
                    Box(house, "Win", new Vector3(HouseWidth * 0.22f, wy, front),
                        new Vector3(1.5f, 1.35f, 0.06f), new Color(0.65f, 0.75f, 0.82f), false);
                    if (s > 0)
                        Box(house, "Win", new Vector3(-HouseWidth * 0.25f, wy, front),
                            new Vector3(1.1f, 1.35f, 0.06f), new Color(0.6f, 0.7f, 0.78f), false);
                }
                // Front garden wall
                Box(house, "Wall", new Vector3(0, 0.45f, HouseDepth / 2f + 1.6f),
                    new Vector3(HouseWidth, 0.9f, 0.25f), brick * 0.85f);
            }
        }

        void Lamp(Transform root, Vector3 pos)
        {
            var lamp = new GameObject("Lamp").transform;
            lamp.SetParent(root, false);
            lamp.position = pos;
            Box(lamp, "Pole", new Vector3(0, 2.6f, 0), new Vector3(0.14f, 5.2f, 0.14f),
                new Color(0.25f, 0.27f, 0.28f), false);
            Box(lamp, "Head", new Vector3(0, 5.25f, 0), new Vector3(0.7f, 0.16f, 0.3f),
                new Color(0.95f, 0.85f, 0.55f), false);
        }

        void Shop(Transform root, Vector3 pos)
        {
            var shop = new GameObject("CornerShop_Fareeds").transform;
            shop.SetParent(root, false);
            shop.position = pos;
            shop.rotation = Quaternion.Euler(0, 180f, 0);
            Box(shop, "Body", new Vector3(0, 3.2f, 0), new Vector3(11f, 6.4f, 9f),
                new Color(0.6f, 0.34f, 0.24f));
            Box(shop, "Fascia", new Vector3(0, 3.6f, 4.56f), new Vector3(11f, 1.0f, 0.12f),
                new Color(0.05f, 0.35f, 0.2f), false);
            Box(shop, "Glass", new Vector3(-2.4f, 1.5f, 4.56f), new Vector3(5.6f, 2.6f, 0.08f),
                new Color(0.55f, 0.68f, 0.72f), false);
            Box(shop, "Door", new Vector3(3.4f, 1.1f, 4.56f), new Vector3(1.1f, 2.2f, 0.1f),
                new Color(0.1f, 0.1f, 0.12f), false);
        }
    }
}
