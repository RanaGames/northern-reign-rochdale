using System;
using System.IO;
using UnityEngine;

namespace NorthernReign
{
    /// <summary>
    /// Save bridge web -> Unity. Web saves live in localStorage `dale.save.v1`
    /// envelope {version, savedAt, state:{sections...}} (CONTRACTS §2).
    /// Unity cannot read Safari localStorage, so migration is file-based:
    /// web build exports the envelope JSON, Unity imports it here, maps the
    /// fields it knows, and preserves the raw envelope verbatim so nothing
    /// is lost for later port stages. Unity-native save: nr-unity-save.json
    /// in Application.persistentDataPath (survives updates, iCloud-excluded
    /// by default on iOS — set backup flag at ship stage).
    /// </summary>
    public static class SaveMigration
    {
        [Serializable]
        public class WebEnvelope
        {
            public int version;
            public string savedAt;
            public WebState state;
        }

        [Serializable]
        public class WebState
        {
            // Field names are best-effort against the web save; unknown
            // sections survive in RawEnvelopeJson, never dropped.
            public int cash;
            public int day;
            public float hour;
        }

        [Serializable]
        public class UnitySave
        {
            public int version = 1;
            public string savedAt;
            public int cash;
            public int day;
            public float hour;
            public string rawWebEnvelopeJson; // verbatim, for later stages
        }

        static string SavePath => Path.Combine(Application.persistentDataPath, "nr-unity-save.json");

        public static bool ImportWebEnvelope(string envelopeJson, GameState gs)
        {
            if (string.IsNullOrEmpty(envelopeJson) || gs == null) return false;
            try
            {
                var env = JsonUtility.FromJson<WebEnvelope>(envelopeJson);
                if (env?.state == null) return false;
                if (env.state.cash != 0) gs.Cash = env.state.cash;
                if (env.state.day > 0) gs.Day = env.state.day;
                if (env.state.hour > 0f) gs.HourOfDay = env.state.hour;
                WriteUnitySave(gs, envelopeJson);
                return true;
            }
            catch (Exception e)
            {
                Debug.LogWarning("SaveMigration import failed: " + e.Message);
                return false;
            }
        }

        public static void WriteUnitySave(GameState gs, string rawWebEnvelopeJson = null)
        {
            var save = new UnitySave
            {
                savedAt = DateTime.UtcNow.ToString("o"),
                cash = gs.Cash,
                day = gs.Day,
                hour = gs.HourOfDay,
                rawWebEnvelopeJson = rawWebEnvelopeJson,
            };
            File.WriteAllText(SavePath, JsonUtility.ToJson(save, true));
        }

        public static bool LoadUnitySave(GameState gs)
        {
            if (!File.Exists(SavePath)) return false;
            try
            {
                var save = JsonUtility.FromJson<UnitySave>(File.ReadAllText(SavePath));
                if (save == null) return false;
                gs.Cash = save.cash;
                gs.Day = Mathf.Max(1, save.day);
                gs.HourOfDay = save.hour;
                return true;
            }
            catch (Exception e)
            {
                Debug.LogWarning("SaveMigration load failed: " + e.Message);
                return false;
            }
        }
    }
}
