using UnityEngine;

namespace NorthernReign
{
    /// <summary>
    /// Slice car: arcade kinematic drive (accel/brake/steer/handbrake).
    /// Owner-tuned web speeds are NOT copied blindly — slice values are
    /// placeholders flagged for his phone verdict. Full vehicle physics
    /// (spec 11) ports onto WheelCollider/Rigidbody later.
    /// </summary>
    public class CarController : MonoBehaviour
    {
        public float MaxSpeedMph = 62f;      // placeholder, owner-tune later
        public float AccelMphPerSec = 18f;   // placeholder
        public float BrakeMphPerSec = 42f;
        public float SteerDegrees = 32f;
        public bool Occupied;
        public Transform[] Wheels;

        float _speedMph;
        float _steer;
        public float SpeedMph => _speedMph;

        /// <summary>throttle -1..1 (pedals/joystick Y), steerInput -1..1.</summary>
        public void Drive(float throttle, float steerInput, bool handbrake, float dt)
        {
            if (!Occupied) { _speedMph = Mathf.MoveTowards(_speedMph, 0f, BrakeMphPerSec * dt); return; }
            float rate = throttle >= 0f ? AccelMphPerSec : BrakeMphPerSec;
            float target = throttle >= 0f ? MaxSpeedMph * throttle : -14f * -throttle;
            if (handbrake) target = 0f;
            _speedMph = Mathf.MoveTowards(_speedMph, target,
                (handbrake ? BrakeMphPerSec * 1.4f : rate) * dt);

            _steer = Mathf.Lerp(_steer, steerInput * SteerDegrees, 8f * dt);
            float speedMs = _speedMph * 0.44704f;
            // Bicycle-ish yaw, scaled down at speed so it doesn't spin
            float yawRate = _steer * Mathf.Clamp(Mathf.Abs(speedMs) / 6f, 0f, 1f)
                            * Mathf.Sign(speedMs == 0f ? 1f : speedMs);
            transform.Rotate(0f, yawRate * dt, 0f);
            transform.position += transform.forward * speedMs * dt;
            transform.position = new Vector3(transform.position.x, 0.45f, transform.position.z);

            if (Wheels != null)
                foreach (var w in Wheels)
                    if (w != null) w.Rotate(speedMs / 0.34f * Mathf.Rad2Deg * dt, 0f, 0f, Space.Self);
        }

        public static CarController BuildSaloon(Vector3 pos, float yaw, Color paint)
        {
            var root = new GameObject("Car_Saloon");
            root.transform.position = pos;
            root.transform.rotation = Quaternion.Euler(0, yaw, 0);
            var car = root.AddComponent<CarController>();

            Material M(Color c) => new Material(Shader.Find("Standard")) { color = c };
            GameObject Part(string n, Vector3 p, Vector3 s, Color c)
            {
                var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
                go.name = n; go.transform.SetParent(root.transform, false);
                go.transform.localPosition = p; go.transform.localScale = s;
                go.GetComponent<MeshRenderer>().sharedMaterial = M(c);
                Destroy(go.GetComponent<BoxCollider>());
                return go;
            }
            Part("Body", new Vector3(0, 0.15f, 0), new Vector3(1.78f, 0.62f, 4.4f), paint);
            Part("Cabin", new Vector3(0, 0.68f, -0.15f), new Vector3(1.62f, 0.55f, 2.2f),
                new Color(0.12f, 0.15f, 0.18f));
            var wheels = new Transform[4];
            Vector3[] wp = { new(-0.82f, -0.12f, 1.45f), new(0.82f, -0.12f, 1.45f),
                             new(-0.82f, -0.12f, -1.45f), new(0.82f, -0.12f, -1.45f) };
            for (int i = 0; i < 4; i++)
            {
                var w = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                w.name = "Wheel" + i;
                w.transform.SetParent(root.transform, false);
                w.transform.localPosition = wp[i];
                w.transform.localRotation = Quaternion.Euler(0, 0, 90f);
                w.transform.localScale = new Vector3(0.68f, 0.24f, 0.68f);
                w.GetComponent<MeshRenderer>().sharedMaterial = M(new Color(0.05f, 0.05f, 0.05f));
                Destroy(w.GetComponent<CapsuleCollider>());
                wheels[i] = w.transform;
            }
            car.Wheels = wheels;
            var col = root.AddComponent<BoxCollider>();
            col.size = new Vector3(1.8f, 1.1f, 4.45f);
            col.center = new Vector3(0, 0.25f, 0);
            return car;
        }
    }
}
