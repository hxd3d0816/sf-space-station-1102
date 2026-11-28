/* Automated task regression. Remote tasks explicitly start at arrival checkpoints. */
(function () {
  'use strict';
  const results = [];
  const snapshot = {
    storage: Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])),
    ship: JSON.parse(JSON.stringify(ship)), settings: { ...SET }, mode: GAME.mode, mission: GAME.mission,
    universe: JSON.parse(JSON.stringify(UNI)), achievements: { ...ACH }, progress: JSON.parse(JSON.stringify(MS))
  };
  const state = () => { const t = SFSFlight.telemetry();return { time: F.time, altitude: t.altitude, clearance: t.clearance, speed: t.speed, vertical: t.vertical, heat: F.heat, dead: F.dead, landed: F.landed, body: F.primaryId, completed: F.missionDone, touchdown: F.touchdownSpeed, fuel: F.parts.reduce((n, p) => n + (p.fuel || 0), 0) }; };
  function setup(id, round, preset = 'orbit', parts) {
    SFSFlight.stop();F.running = false;
    GAME.mode = 'mission';GAME.mission = MISSIONS.find(m => m.id === id);
    ship = { parts: (parts || PRESETS[preset].parts).map(t => ({ t })), boosters: 0, bstType: 'bst' };
    UNI.vessels = [];UNI.time = round * 137;SET.infinite = false;SET.fx = false;SET.traj = false;muted = true;
    for (const key of Object.keys(K)) K[key] = false;
    const error = launchCheck();if (error) throw new Error(error);
    startFlight();F.running = false;F.sas = true;
  }
  function arrival(bodyId, altitude, angle, vertical, tangent) {
    const body = BODIES[bodyId], bs = bodyStateAt(bodyId, F.time), ux = Math.sin(angle), uy = Math.cos(angle);
    F.pos = { x: bs.x + ux * (body.R + altitude), y: bs.y + uy * (body.R + altitude) };
    F.vel = { x: bs.vx + ux * vertical + uy * tangent, y: bs.vy + uy * vertical - ux * tangent };
    F.primaryId = bodyId;F.landed = false;F.throttle = 0;F.th = angle;F.om = 0;F.heat = 0;F.visited[bodyId] = 1;
  }
  function stepUntil(predicate, seconds, control = () => {}, dt = 0.05) {
    for (let i = 0; i < Math.ceil(seconds / dt) && !F.dead && !predicate(); i++) { control();simStep(dt); }
    return !!predicate();
  }
  function launch(seconds) { F.throttle = 1;stepUntil(() => false, seconds, () => { if (activeStageStats().fuel < 1 && stageCount() > 1) { doStage();F.throttle = 1; } }); }
  function assert(ok, message) { if (!ok) throw new Error(message + ': ' + JSON.stringify(state())); }
  function runTask(id, round) {
    const record = { round, id, name: MISSIONS.find(m => m.id === id).n, ok: false, checkpoints: [] };
    try {
      if (id === 'm1') {
        setup(id, round);F.throttle = 1;
        assert(stepUntil(() => F.missionDone, 800, () => {
          if (activeStageStats().fuel < 1 && stageCount() > 1) doStage();
          const t = SFSFlight.telemetry(), energy = t.speed * t.speed / 2 - t.body.GM / t.radius;
          const apocentre = energy < 0 ? -t.body.GM / energy - t.body.R : Infinity;
          F.throttle = t.vertical >= 0 && apocentre < 112000 ? 1 : 0;
        }), 'failed to cross the Karman line');
        record.checkpoints.push({ phase: 'full-launch-to-space', ...state() });
        F.throttle = 0;SFSFlight.begin('return');
        let returnStages = 0;
        assert(stepUntil(() => F.landed, 2400, () => { if (activeStageStats().fuel < 1 && stageCount() > 1) { doStage();returnStages++; } }), 'failed to return and land on Earth');
        assert(F.landBody === 'earth' && !F.dead, 'return landed on wrong body');
        record.checkpoints.push({ phase: 'full-return-to-earth', returnStages, ...state() });
      } else if (id === 'm2') {
        setup(id, round);launch(3);
        const radius = BODIES.earth.R + 200000, angle = round * 0.39;
        arrival('earth', 200000, angle, 0, Math.sqrt(BODIES.earth.GM / radius) * 0.8);
        record.initialCondition = 'apocentre checkpoint with low pericentre; real insertion burn and half-orbit coast';
        F.th = angle + Math.PI / 2;F.throttle = 1;
        assert(stepUntil(() => { const o = orbitElems();return o && !o.hyper && o.pe > BODIES.earth.R + 120000; }, 45), 'orbit insertion burn failed');
        F.throttle = 0;F.warp = 100;
        assert(stepUntil(() => F.missionDone, 150), 'stable half-orbit hold failed');
        record.checkpoints.push({ phase: 'actual-insertion-and-half-orbit', orbit: orbitElems(), ...state() });
        F.warp = 1;SFSFlight.begin('return');
        assert(stepUntil(() => F.landed, 8000), 'return from actual Earth orbit failed');
        record.checkpoints.push({ phase: 'actual-deorbit-and-return', ...state() });
      } else if (id === 'm3') {
        setup(id, round, 'orbit', ['cap', 'tkS', 'enS', 'legF']);launch(3);
        arrival('moon', 12000 + round * 17, round * 0.43, -80, 8);
        record.initialCondition = 'lunar arrival at 12 km, descending with lateral velocity; real powered descent';
        SFSFlight.begin('land');assert(stepUntil(() => F.missionDone, 1500), 'lunar descent failed');
        assert(F.landed && F.landBody === 'moon', 'moon landing did not satisfy original mission');
        record.checkpoints.push({ phase: 'lunar-powered-touchdown', ...state() });
      } else if (id === 'm4') {
        setup(id, round, 'orbit', ['cap', 'tkS', 'enS']);launch(3);
        const radius = BODIES.mars.R + 220000, angle = round * 0.51;
        arrival('mars', 220000, angle, 0, Math.sqrt(2 * BODIES.mars.GM / radius) * 1.03);
        record.initialCondition = 'hyperbolic Mars arrival above 150 km; real retrograde capture burn';
        F.th = angle - Math.PI / 2;F.throttle = 1;
        assert(stepUntil(() => { const o = orbitElems();return F.missionDone && o && !o.hyper && o.ap < BODIES.mars.soi * 0.75 && o.pe > BODIES.mars.R + 150000; }, 45), 'Mars capture failed');F.throttle = 0;
        record.checkpoints.push({ phase: 'mars-capture', orbit: orbitElems(), ...state() });
      } else if (id === 'm5' || id === 'm6') {
        setup(id, round, 'orbit', ['core', 'atp', 'tkS', 'enS']);launch(3);
        const body = id === 'm5' ? 'venus' : 'jupiter', height = id === 'm5' ? 82000 : 152000;
        arrival(body, height + round * 11, round * 0.29, -120, 10);
        record.initialCondition = body + ' arrival above the original atmospheric mission boundary with a real probe';
        assert(stepUntil(() => F.missionDone, 120), 'probe never crossed mission atmosphere boundary');
        record.checkpoints.push({ phase: 'probe-atmosphere-entry', ...state() });
      } else if (id === 'm7') {
        setup(id, round, 'f9');launch(20 + round * 0.1);
        assert(!F.landed && !F.dead, 'Falcon never lifted off');doStage();
        const index = UNI.vessels.findIndex(v => v.stage);assert(index >= 0, 'separated stage missing');
        switchVessel(index);F.running = false;
        assert(F.stage && F.parts.some(p => p.t === 'm1d9'), 'wrong vessel selected for recovery');
        record.checkpoints.push({ phase: 'real-ascent-separation-and-switch', ...state() });
        SFSFlight.begin('land');assert(stepUntil(() => F.missionDone, 1800), 'Falcon stage recovery failed');
        assert(F.landed && F.landBody === 'earth' && ACH.stageBack, 'original recovery achievement missing');
        record.checkpoints.push({ phase: 'first-stage-powered-touchdown', ...state() });
      }
      render();
      assert(!!MS.done[id], 'original mission progress was not saved');record.ok = true;
    } catch (error) { record.error = error.message;record.final = state(); }
    finally { SFSFlight.stop();F.running = false;results.push(record); }
    return record;
  }
  async function run(rounds = 10) {
    window.MISSION_CAMPAIGN_RESULT = { running: true, rounds, results, completed: 0 };
    try {
      for (let round = 1; round <= rounds; round++) {
        MS.done = {};ACH = {};
        for (const mission of MISSIONS) {
          runTask(mission.id, round);window.MISSION_CAMPAIGN_RESULT.completed = results.length;
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
    } finally {
      SFSFlight.stop();F.running = false;ship = snapshot.ship;GAME.mode = snapshot.mode;GAME.mission = snapshot.mission;ACH = snapshot.achievements;Object.assign(MS, snapshot.progress);
      for (const key of Object.keys(UNI)) delete UNI[key];Object.assign(UNI, snapshot.universe);
      for (const key of Object.keys(SET)) delete SET[key];Object.assign(SET, snapshot.settings);
      for (const key of Object.keys(localStorage)) localStorage.removeItem(key);
      for (const [key, value] of Object.entries(snapshot.storage)) localStorage.setItem(key, value);
      $('toasts').replaceChildren();setMode('menu');
      Object.assign(window.MISSION_CAMPAIGN_RESULT, { running: false, failures: results.filter(r => !r.ok).length });
    }
    return window.MISSION_CAMPAIGN_RESULT;
  }
  window.MissionCampaign = { run, runTask, results };
})();
