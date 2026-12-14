using UnityEngine;

namespace NorthernReign
{
    /// <summary>Slice-level state: cash + in-game clock. Full economy ports later (PORT-MAP).</summary>
    public class GameState : MonoBehaviour
    {
        public static GameState Instance { get; private set; }
        public int Cash = 250;
        [Range(0f, 24f)] public float HourOfDay = 10.5f;
        public int Day = 1;
        public float MinutesPerRealSecond = 1f; // 1 real sec = 1 game min, matches web feel roughly

        void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
        }

        void Update()
        {
            HourOfDay += MinutesPerRealSecond * Time.deltaTime / 60f;
            if (HourOfDay >= 24f) { HourOfDay -= 24f; Day++; }
        }

        public string ClockText
        {
            get
            {
                int h = Mathf.FloorToInt(HourOfDay);
                int m = Mathf.FloorToInt((HourOfDay - h) * 60f);
                return $"Day {Day}  {h:00}:{m:00}";
            }
        }
    }
}
