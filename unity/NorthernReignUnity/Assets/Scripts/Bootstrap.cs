using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace NorthernReign
{
    /// <summary>
    /// Vertical slice entry point. The scene needs ONE GameObject with this
    /// component (Editor/SceneSetup.cs creates it); everything else is built
    /// in code so the slice is reviewable/diffable without binary scenes.
    /// Slice proves: Deeplish block, on-foot + joystick, bird's-eye/chase,
    /// enter/drive/exit car, HUD, cast GLB on player, save load.
    /// </summary>
    public class Bootstrap : MonoBehaviour
    {
        PlayerController _player;
        CarController _car;
        CameraRig _rig;
        HudController _hud;
        TouchJoystick _stick;
        bool _driving;
        float _throttle;
        float _steer;

        void Start()
        {
            Application.targetFrameRate = 60;
            Screen.orientation = ScreenOrientation.LandscapeLeft;

            var gs = gameObject.AddComponent<GameState>();
            SaveMigration.LoadUnitySave(gs);

            // Light + sky
            var sun = new GameObject("Sun").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.15f;
            sun.transform.rotation = Quaternion.Euler(52f, -35f, 0f);
            RenderSettings.ambientLight = new Color(0.55f, 0.58f, 0.62f);
            if (Camera.main != null)
            {
                Camera.main.backgroundColor = new Color(0.62f, 0.68f, 0.74f); // Rochdale grey-blue
                Camera.main.farClipPlane = 400f;
                _rig = Camera.main.gameObject.AddComponent<CameraRig>();
            }

            // World
            var gen = new GameObject("WorldGen").AddComponent<DeeplishBlockGenerator>();
            gen.Generate();

            // Player (fallback capsule + cast GLB swap-in)
            var playerGo = new GameObject("Player");
            playerGo.transform.position = new Vector3(2.5f, 0.2f, 6f);
            var cc = playerGo.AddComponent<CharacterController>();
            cc.height = 1.78f; cc.radius = 0.34f; cc.center = new Vector3(0, 0.89f, 0);
            var body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "FallbackBody";
            body.transform.SetParent(playerGo.transform, false);
            body.transform.localPosition = new Vector3(0, 0.89f, 0);
            body.transform.localScale = new Vector3(0.62f, 0.89f, 0.62f);
            body.GetComponent<MeshRenderer>().sharedMaterial =
                new Material(Shader.Find("Standard")) { color = new Color(0.16f, 0.16f, 0.18f) };
            Destroy(body.GetComponent<CapsuleCollider>());
            playerGo.AddComponent<CastModelLoader>().GlbFileName = "you-lod.glb";
            _player = playerGo.AddComponent<PlayerController>();

            // Car parked on Milkstone Rd
            _car = CarController.BuildSaloon(new Vector3(-6f, 0.45f, 1.8f), 90f,
                new Color(0.35f, 0.38f, 0.42f));

            if (_rig != null)
            {
                _rig.Target = _player.transform;
                _rig.transform.position = _player.transform.position + new Vector3(0, 34f, -16f);
            }

            BuildHud(gs);
            _player.Joystick = _stick;
            _hud.Player = _player.transform;
        }

        void BuildHud(GameState gs)
        {
            if (FindFirstObjectByType<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem", typeof(EventSystem),
                    typeof(StandaloneInputModule));
                es.transform.SetParent(transform, false);
            }
            var canvasGo = new GameObject("Canvas", typeof(Canvas), typeof(CanvasScaler),
                typeof(GraphicRaycaster));
            var canvas = canvasGo.GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            var scaler = canvasGo.GetComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(844f, 390f); // iPhone 13 landscape
            scaler.matchWidthOrHeight = 0.5f;
            Transform root = canvasGo.transform;

            _hud = canvasGo.AddComponent<HudController>();
            // Top bar pills
            HudController.MakePanel(root, "TopBar", new Vector2(0.5f, 1f),
                new Vector2(0, -26f), new Vector2(430f, 40f), new Color(0.05f, 0.06f, 0.08f, 0.78f));
            _hud.CashText = HudController.MakeText(root, "Cash", new Vector2(0.5f, 1f),
                new Vector2(-120f, -26f), new Vector2(180f, 36f), 22);
            _hud.ClockText = HudController.MakeText(root, "Clock", new Vector2(0.5f, 1f),
                new Vector2(110f, -26f), new Vector2(220f, 36f), 20);
            // Tasks top-centre under top bar (never over thumbstick)
            HudController.MakePanel(root, "Tasks", new Vector2(0.5f, 1f),
                new Vector2(0, -86f), new Vector2(320f, 52f), new Color(0.05f, 0.06f, 0.08f, 0.72f));
            _hud.TaskText = HudController.MakeText(root, "TaskText", new Vector2(0.5f, 1f),
                new Vector2(0, -86f), new Vector2(310f, 48f), 17);
            _hud.TaskText.text = "TASKS\nExplore Deeplish — find the saloon";
            // Minimap placeholder top-left
            HudController.MakePanel(root, "Minimap", new Vector2(0f, 1f),
                new Vector2(82f, -82f), new Vector2(140f, 140f), new Color(0.07f, 0.09f, 0.08f, 0.8f));
            var dot = HudController.MakePanel(root, "MinimapDot", new Vector2(0f, 1f),
                new Vector2(82f, -82f), new Vector2(10f, 10f), new Color(0.95f, 0.8f, 0.25f));
            _hud.MinimapDot = dot.rectTransform;
            var mmLabel = HudController.MakeText(root, "MinimapLabel", new Vector2(0f, 1f),
                new Vector2(82f, -162f), new Vector2(140f, 24f), 15);
            mmLabel.text = "DEEPLISH";
            // Prompt centre-bottom, clear of stick
            _hud.PromptText = HudController.MakeText(root, "Prompt", new Vector2(0.5f, 0f),
                new Vector2(0, 64f), new Vector2(420f, 40f), 21);

            // Joystick bottom-left (invisible capture area, visible base/knob)
            var stickArea = HudController.MakePanel(root, "StickArea", new Vector2(0f, 0f),
                new Vector2(120f, 110f), new Vector2(230f, 210f), new Color(0, 0, 0, 0));
            var baseImg = HudController.MakePanel(root, "StickBase", new Vector2(0f, 0f),
                new Vector2(120f, 110f), new Vector2(130f, 130f), new Color(1, 1, 1, 0.14f));
            var knob = HudController.MakePanel(root, "StickKnob", new Vector2(0f, 0f),
                new Vector2(120f, 110f), new Vector2(56f, 56f), new Color(1, 1, 1, 0.4f));
            _stick = stickArea.gameObject.AddComponent<TouchJoystick>();
            _stick.Background = baseImg.rectTransform;
            _stick.Knob = knob.rectTransform;

            // Buttons bottom-right, >=44pt targets
            HudController.MakeButton(root, "CAM", new Vector2(1f, 0f),
                new Vector2(-70f, 170f), new Vector2(92f, 56f),
                () => { if (_rig != null) _rig.Toggle(); });
            HudController.MakeButton(root, "ENTER", new Vector2(1f, 0f),
                new Vector2(-70f, 96f), new Vector2(92f, 56f), ToggleCar);
            HudController.MakeButton(root, "GAS", new Vector2(1f, 0f),
                new Vector2(-180f, 96f), new Vector2(92f, 56f),
                () => _throttle = _throttle > 0f ? 0f : 1f);
            HudController.MakeButton(root, "BRAKE", new Vector2(1f, 0f),
                new Vector2(-180f, 170f), new Vector2(92f, 56f),
                () => _throttle = _throttle < 0f ? 0f : -1f);
        }

        void ToggleCar()
        {
            if (!_driving)
            {
                float d = Vector3.Distance(_player.transform.position, _car.transform.position);
                if (d > 4.5f) { _hud.SetPrompt("Too far from the car"); return; }
                _driving = true;
                _car.Occupied = true;
                _player.InputEnabled = false;
                _player.gameObject.SetActive(false);
                if (_rig != null) _rig.Target = _car.transform;
                _hud.SetPrompt("Driving — ENTER to get out");
            }
            else
            {
                _driving = false;
                _car.Occupied = false;
                _throttle = 0f;
                _player.gameObject.SetActive(true);
                _player.transform.position = _car.transform.position
                    + _car.transform.right * -2.2f + Vector3.up * 0.2f;
                _player.InputEnabled = true;
                if (_rig != null) _rig.Target = _player.transform;
                _hud.SetPrompt("");
                SaveMigration.WriteUnitySave(GameState.Instance);
            }
        }

        void Update()
        {
            if (_car == null || _player == null) return;
            if (!_driving)
            {
                float d = Vector3.Distance(_player.transform.position, _car.transform.position);
                _hud.SetPrompt(d <= 4.5f ? "Tap ENTER to drive" : "");
                _car.Drive(0f, 0f, false, Time.deltaTime);
            }
            else
            {
                _steer = _stick != null ? _stick.Value.x : 0f;
#if UNITY_EDITOR || UNITY_STANDALONE
                if (Input.GetKey(KeyCode.W)) _throttle = 1f;
                if (Input.GetKey(KeyCode.S)) _throttle = -1f;
                _steer += Input.GetAxisRaw("Horizontal");
                if (Input.GetKeyDown(KeyCode.C) && _rig != null) _rig.Toggle();
                if (Input.GetKeyDown(KeyCode.E)) ToggleCar();
#endif
                _car.Drive(_throttle, Mathf.Clamp(_steer, -1f, 1f),
                    Input.GetKey(KeyCode.Space), Time.deltaTime);
                _hud.SetPrompt($"{Mathf.RoundToInt(Mathf.Abs(_car.SpeedMph))} mph — ENTER to get out");
            }
#if UNITY_EDITOR || UNITY_STANDALONE
            if (!_driving && Input.GetKeyDown(KeyCode.E)) ToggleCar();
            if (Input.GetKeyDown(KeyCode.C) && _rig != null) _rig.Toggle();
#endif
        }

        void OnApplicationPause(bool paused)
        {
            if (paused && GameState.Instance != null)
                SaveMigration.WriteUnitySave(GameState.Instance);
        }
    }
}
