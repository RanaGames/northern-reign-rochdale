using UnityEngine;

namespace NorthernReign
{
    /// <summary>On-foot controller. Input via TouchJoystick (mobile) + WASD (desktop test).</summary>
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        public float WalkSpeed = 4.2f;
        public float RunSpeed = 7.5f;
        public float TurnSpeed = 12f;
        public TouchJoystick Joystick;
        public bool InputEnabled = true;

        CharacterController _cc;
        float _vy;

        void Awake() => _cc = GetComponent<CharacterController>();

        void Update()
        {
            if (!InputEnabled) return;
            Vector2 input = Joystick != null ? Joystick.Value : Vector2.zero;
#if UNITY_EDITOR || UNITY_STANDALONE
            input.x += Input.GetAxisRaw("Horizontal");
            input.y += Input.GetAxisRaw("Vertical");
#endif
            input = Vector2.ClampMagnitude(input, 1f);

            // Camera-relative movement so bird's-eye and chase both feel right
            Transform cam = Camera.main != null ? Camera.main.transform : transform;
            Vector3 fwd = Vector3.ProjectOnPlane(cam.forward, Vector3.up).normalized;
            Vector3 right = Vector3.ProjectOnPlane(cam.right, Vector3.up).normalized;
            Vector3 move = (right * input.x + fwd * input.y);
            bool running = input.magnitude > 0.85f;
            float speed = running ? RunSpeed : WalkSpeed;

            if (move.sqrMagnitude > 0.001f)
            {
                Quaternion target = Quaternion.LookRotation(move.normalized, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, target, TurnSpeed * Time.deltaTime);
            }

            _vy = _cc.isGrounded ? -1f : _vy - 22f * Time.deltaTime;
            Vector3 velocity = move * speed + Vector3.up * _vy;
            _cc.Move(velocity * Time.deltaTime);
        }
    }
}
