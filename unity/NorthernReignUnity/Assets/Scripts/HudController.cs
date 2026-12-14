using UnityEngine;
using UnityEngine.UI;

namespace NorthernReign
{
    /// <summary>
    /// Slice HUD built in code: cash/clock pills top, minimap placeholder
    /// (player dot on district outline), camera toggle, interact prompt.
    /// Tasks panel deliberately top-centre — owner verdict 2026-12-14:
    /// never cover the thumbstick.
    /// </summary>
    public class HudController : MonoBehaviour
    {
        public Text CashText;
        public Text ClockText;
        public Text TaskText;
        public Text PromptText;
        public RectTransform MinimapDot;
        public Transform Player;
        public float MinimapWorldExtent = 110f;

        public static Font UiFont => Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");

        public static Text MakeText(Transform parent, string name, Vector2 anchor, Vector2 pos,
            Vector2 size, int fontSize, TextAnchor align = TextAnchor.MiddleCenter)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Text));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = rt.anchorMax = anchor;
            rt.anchoredPosition = pos;
            rt.sizeDelta = size;
            var t = go.GetComponent<Text>();
            t.font = UiFont; t.fontSize = fontSize; t.alignment = align;
            t.color = Color.white;
            t.horizontalOverflow = HorizontalWrapMode.Overflow;
            var shadow = go.AddComponent<Shadow>();
            shadow.effectColor = new Color(0, 0, 0, 0.8f);
            shadow.effectDistance = new Vector2(1.5f, -1.5f);
            return t;
        }

        public static Image MakePanel(Transform parent, string name, Vector2 anchor, Vector2 pos,
            Vector2 size, Color c)
        {
            var go = new GameObject(name, typeof(RectTransform), typeof(Image));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = rt.anchorMax = anchor;
            rt.anchoredPosition = pos;
            rt.sizeDelta = size;
            var img = go.GetComponent<Image>();
            img.color = c;
            return img;
        }

        public static Button MakeButton(Transform parent, string label, Vector2 anchor, Vector2 pos,
            Vector2 size, UnityEngine.Events.UnityAction onClick)
        {
            var img = MakePanel(parent, "Btn_" + label, anchor, pos, size,
                new Color(0.08f, 0.09f, 0.11f, 0.82f));
            var btn = img.gameObject.AddComponent<Button>();
            btn.onClick.AddListener(onClick);
            var t = MakeText(img.transform, "Label", new Vector2(0.5f, 0.5f), Vector2.zero,
                size, 20);
            t.text = label;
            return btn;
        }

        void Update()
        {
            var gs = GameState.Instance;
            if (gs != null)
            {
                if (CashText != null) CashText.text = "£" + gs.Cash.ToString("N0");
                if (ClockText != null) ClockText.text = gs.ClockText;
            }
            if (MinimapDot != null && Player != null)
            {
                Vector3 p = Player.position;
                MinimapDot.anchoredPosition = new Vector2(
                    Mathf.Clamp(p.x / MinimapWorldExtent, -1f, 1f) * 62f,
                    Mathf.Clamp(p.z / MinimapWorldExtent, -1f, 1f) * 62f);
            }
        }

        public void SetPrompt(string s)
        {
            if (PromptText != null) PromptText.text = s ?? "";
        }
    }
}
