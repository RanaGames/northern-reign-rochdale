using UnityEngine;

namespace NorthernReign
{
    /// <summary>
    /// Bird's-eye is the heart (owner, 2026-12-11); chase cam is the option
    /// alongside it. Custom rig for the slice — Cinemachine decision deferred
    /// to chase-polish stage (PORT-MAP), fewer deps while proving the port.
    /// </summary>
    public class CameraRig : MonoBehaviour
    {
        public enum Mode { BirdsEye, Chase }
        public Mode Current = Mode.BirdsEye;
        public Transform Target;
        public float BirdsEyeHeight = 34f;
        public float BirdsEyeBack = 16f;
        public float ChaseDistance = 8.5f;
        public float ChaseHeight = 3.2f;
        public float Smooth = 6f;

        public void Toggle()
        {
            Current = Current == Mode.BirdsEye ? Mode.Chase : Mode.BirdsEye;
        }

        void LateUpdate()
        {
            if (Target == null) return;
            Vector3 desired;
            Quaternion desiredRot;
            if (Current == Mode.BirdsEye)
            {
                desired = Target.position + new Vector3(0f, BirdsEyeHeight, -BirdsEyeBack);
                desiredRot = Quaternion.LookRotation(Target.position + Vector3.up * 1f - desired, Vector3.up);
            }
            else
            {
                Vector3 back = -Target.forward * ChaseDistance + Vector3.up * ChaseHeight;
                desired = Target.position + back;
                // Occlusion pull-in: don't clip through terrace walls
                Vector3 origin = Target.position + Vector3.up * 1.6f;
                Vector3 dir = desired - origin;
                if (Physics.Raycast(origin, dir.normalized, out RaycastHit hit, dir.magnitude))
                    desired = origin + dir.normalized * Mathf.Max(1.2f, hit.distance - 0.3f);
                desiredRot = Quaternion.LookRotation(Target.position + Vector3.up * 1.4f - desired, Vector3.up);
            }
            float t = 1f - Mathf.Exp(-Smooth * Time.deltaTime);
            transform.position = Vector3.Lerp(transform.position, desired, t);
            transform.rotation = Quaternion.Slerp(transform.rotation, desiredRot, t);
        }
    }
}
