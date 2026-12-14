using UnityEngine;
using UnityEngine.EventSystems;

namespace NorthernReign
{
    /// <summary>Floating-origin thumbstick, bottom-left. Value in [-1,1]^2.</summary>
    public class TouchJoystick : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        public RectTransform Background;
        public RectTransform Knob;
        public float Radius = 70f;
        public Vector2 Value { get; private set; }

        Vector2 _origin;
        int _pointerId = -999;

        public void OnPointerDown(PointerEventData e)
        {
            _pointerId = e.pointerId;
            _origin = e.position;
            Background.position = e.position;
            OnDrag(e);
        }

        public void OnDrag(PointerEventData e)
        {
            if (e.pointerId != _pointerId) return;
            Vector2 delta = e.position - _origin;
            Value = Vector2.ClampMagnitude(delta / Radius, 1f);
            Knob.position = _origin + Value * Radius;
        }

        public void OnPointerUp(PointerEventData e)
        {
            if (e.pointerId != _pointerId) return;
            _pointerId = -999;
            Value = Vector2.zero;
            Knob.position = Background.position;
        }
    }
}
