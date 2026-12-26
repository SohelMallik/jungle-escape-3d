/**
 * Jungle Escape 3D - Main Application Entry
 * Renders Three.js WebGL viewport with decoupled high-performance React UI overlay
 * supporting Endless Runner Chase Mode and Open-World Free Exploration Mode.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/engine/GameEngine';
import { SaveManager, INITIAL_CHARACTERS } from './game/data/SaveManager';
import { SoundEffects, REMIX_TRACKS } from './game/audio/SoundEffects';
import {
  AuthUser,
  BeastState,
  CharacterDef,
  ExploreState,
  GameState,
  PowerUpState,
  RemixId,
  RunnerRouteId,
  RunnerRouteInfo,
  RunSummary,
  SaveData,
  TimeOfDayPreset,
  WeatherType,
} from './types/game';
import { RUNNER_ROUTE_META, RUNNER_ROUTE_ORDER } from './game/engine/ProceduralAssets';
import { HUD } from './components/HUD';
import { ExploreHUD } from './components/ExploreHUD';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';
import { ShopModal } from './components/ShopModal';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { RouteSelectModal } from './components/RouteSelectModal';
import { SettingsModal } from './components/SettingsModal';
import { DocsViewerModal } from './components/DocsViewerModal';
import { AuthModal } from './components/AuthModal';
import { RemixModal } from './components/RemixModal';
import { AuthService } from './game/auth/AuthService';
import { AutoErrorHealer } from './game/diagnostics/AutoErrorHealer';

const INITIAL_EXPLORE_STATE: ExploreState = {
  locationName: 'Sunstone Coastal Village',
  surfaceType: 'ROAD',
  speedMode: 'IDLE',
  timeOfDayLabel: 'Sunny Blue Sky',
  timeOfDayPreset: 'AUTO',
  isNight: false,
  weatherLabel: 'Clear Breeze',
  weatherPreset: 'AUTO',
  isRaining: false,
  nearbyPrompt: null,
  interactFeedback: null,
  interactionsCompleted: 0,
  totalInteractions: 8,
  coinsCollected: 0,
  isSprinting: false,
  battle: {
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    enemiesDefeated: 0,
    activeEnemies: 6,
    wave: 1,
    comboCount: 0,
    isBlocking: false,
    specialCooldown: 0,
    targetEnemyName: null,
    targetEnemyHp: 0,
    targetEnemyMaxHp: 1,
    battleStatus: null,
  },
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // App UI State
  const [saveData, setSaveData] = useState<SaveData>(() => SaveManager.load());
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [gameState, setGameState] = useState<GameState>('MAIN_MENU');
  const [activeChar, setActiveChar] = useState<CharacterDef>(() => {
    const curSave = SaveManager.getSave();
    return INITIAL_CHARACTERS.find((c) => c.id === curSave.selectedCharacterId) || INITIAL_CHARACTERS[0];
  });

  // Gameplay Live Metrics
  const [stats, setStats] = useState({ distance: 0, score: 0, coins: 0, speed: 16 });
  const [activePowerUps, setActivePowerUps] = useState<PowerUpState[]>([]);
  const [beastState, setBeastState] = useState<BeastState>({
    isChasing: true,
    proximity: 1,
    wallHits: 0,
    statusMessage: null,
  });
  const [routeInfo, setRouteInfo] = useState<RunnerRouteInfo>({
    routeId: 'JUNGLE',
    routeName: 'Jungle Route',
    nextRouteName: 'Ocean Route',
    progress: 0,
    bannerMessage: null,
  });
  const [exploreState, setExploreState] = useState<ExploreState>(INITIAL_EXPLORE_STATE);
  const [skyStatus, setSkyStatus] = useState<{ label: string; preset: TimeOfDayPreset; isNight: boolean }>({
    label: 'Sunny Blue Sky',
    preset: 'AUTO',
    isNight: false,
  });
  const [weatherStatus, setWeatherStatus] = useState<{ label: string; preset: WeatherType; isRaining: boolean }>({
    label: 'Clear Breeze',
    preset: 'AUTO',
    isRaining: false,
  });
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);
  const [countdownNum, setCountdownNum] = useState<number>(3);

  // Active Modals
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isCharSelectOpen, setIsCharSelectOpen] = useState(false);
  const [isRouteSelectOpen, setIsRouteSelectOpen] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState<RunnerRouteId | null>(null);
  const [lockSelectedRoute, setLockSelectedRoute] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRemixOpen, setIsRemixOpen] = useState(false);
  const [isDocsOpen, setIsDocsOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');

  // Swipe & Orbit Pointer Tracking
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const orbitDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    button: number;
    isTouch: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    pointerId: null,
    button: 0,
    isTouch: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  // Restore User Session on Mount
  useEffect(() => {
    AuthService.fetchCurrentUser().then((user) => {
      if (user) {
        setCurrentUser(user);
        if (user.saveData) {
          const merged = SaveManager.mergeCloudSave(user.saveData);
          setSaveData({ ...merged });
          const char = INITIAL_CHARACTERS.find((c) => c.id === merged.selectedCharacterId) || INITIAL_CHARACTERS[0];
          setActiveChar(char);
          engineRef.current?.setCharacter(char);
          engineRef.current?.setUpgrades(merged.upgrades);
        }
      }
    });
  }, []);

  // Initialize Game Engine on Mount
  useEffect(() => {
    if (!canvasMountRef.current) return;

    SoundEffects.setMuted(saveData.settings.isMuted);
    SoundEffects.setSfxVolume(saveData.settings.soundVolume);
    SoundEffects.setMusicVolume(saveData.settings.musicVolume);
    SoundEffects.setRemix(saveData.settings.remixId || 'JUNGLE_BASS', false);

    const engine = new GameEngine(
      canvasMountRef.current,
      activeChar,
      {
        onStatsUpdate: (s) => setStats(s),
        onPowerUpsUpdate: (p) => setActivePowerUps(p),
        onBeastUpdate: (b) => setBeastState(b),
        onRouteChange: (r) => setRouteInfo(r),
        onExploreUpdate: (ex) => setExploreState(ex),
        onExploreCoinReward: (coins) => {
          SaveManager.addCoins(coins);
          const updatedSave = { ...SaveManager.getSave() };
          setSaveData(updatedSave);
          AuthService.syncSaveData(updatedSave);
        },
        onTimeOfDayChange: (label, preset, isNight) => {
          setSkyStatus({ label, preset, isNight });
        },
        onWeatherChange: (label, preset, isRaining) => {
          setWeatherStatus({ label, preset, isRaining });
        },
        onStateChange: (st) => setGameState(st),
        onCountdownUpdate: (num) => setCountdownNum(num),
        onGameOver: (summary) => {
          if (summary.mode === 'BATTLE') {
            setLastSummary(summary);
            return;
          }
          const rec = SaveManager.recordRun(summary.score, summary.distance, summary.coins);
          summary.isNewHighScore = rec.isNewHighScore;
          summary.isNewBestDistance = rec.isNewBestDistance;
          setLastSummary(summary);
          const updatedSave = { ...SaveManager.getSave() };
          setSaveData(updatedSave);
          AuthService.syncSaveData(updatedSave);
        },
      },
      {
        highScore: saveData.highScore,
        bestDistance: saveData.bestDistance,
        upgrades: saveData.upgrades,
      }
    );

    engineRef.current = engine;
    engine.setGraphicsQuality(saveData.settings.graphicsQuality || 'AUTO');

    AutoErrorHealer.init({
      getGameState: () => engine.getGameState(),
      onRecoverPlayerPosition: (safeLane) => engine.recoverPlayerToSafeLane(safeLane),
      onRebuildEngine: () => engine.returnToMainMenu(),
      onClearCorruptedState: () => {
        setIsShopOpen(false);
        setIsCharSelectOpen(false);
        setIsSettingsOpen(false);
        setIsDocsOpen(false);
        setIsAuthOpen(false);
        engine.recoverPlayerToSafeLane(0);
      },
      onRefreshSaveData: () => {
        setSaveData({ ...SaveManager.load() });
      },
    });

    return () => {
      AutoErrorHealer.dispose();
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keyboard Event Listeners (Both Endless Runner & Open-World Free Explore)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isShopOpen || isCharSelectOpen || isRouteSelectOpen || isSettingsOpen || isRemixOpen || isDocsOpen || isAuthOpen) {
        if (e.key === 'Escape') {
          setIsShopOpen(false);
          setIsCharSelectOpen(false);
          setIsRouteSelectOpen(false);
          setIsSettingsOpen(false);
          setIsRemixOpen(false);
          setIsDocsOpen(false);
          setIsAuthOpen(false);
        }
        return;
      }

      if (!engineRef.current) return;

      // Global Sky Day/Night ('T') & Weather ('R') Shortcuts
      if (e.key === 't' || e.key === 'T') {
        if (!e.repeat) engineRef.current.cycleTimeOfDayPreset();
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        if (!e.repeat) engineRef.current.cycleWeatherPreset();
        return;
      }

      if (gameState === 'EXPLORING') {
        switch (e.key) {
          case 'w':
          case 'W':
          case 'ArrowUp':
            engineRef.current.setExploreInput('forward', true);
            break;
          case 's':
          case 'S':
          case 'ArrowDown':
            engineRef.current.setExploreInput('backward', true);
            break;
          case 'a':
          case 'A':
          case 'ArrowLeft':
            engineRef.current.setExploreInput('left', true);
            break;
          case 'd':
          case 'D':
          case 'ArrowRight':
            engineRef.current.setExploreInput('right', true);
            break;
          case 'Shift':
            engineRef.current.setExploreInput('sprint', true);
            break;
          case 'q':
          case 'Q':
            engineRef.current.setExploreInput('camLeft', true);
            break;
          case 'c':
          case 'C':
            engineRef.current.setExploreInput('camRight', true);
            break;
          case ' ':
            e.preventDefault();
            if (!e.repeat) engineRef.current.exploreJump();
            break;
          case 'e':
          case 'E':
            if (!e.repeat) engineRef.current.triggerExploreInteract();
            break;
          case 'f':
          case 'F':
          case 'j':
          case 'J':
            if (!e.repeat) engineRef.current.triggerExploreAttack(false);
            break;
          case 'k':
          case 'K':
          case 'x':
          case 'X':
            if (!e.repeat) engineRef.current.triggerExploreAttack(true);
            break;
          case 'b':
          case 'B':
            if (!e.repeat) engineRef.current.setExploreBlocking(true);
            break;
          case 'Escape':
            if (!e.repeat) engineRef.current.returnToMainMenu();
            break;
        }
        return;
      }

      if (e.repeat) return;

      switch (e.key) {
        case '1':
          if (gameState === 'PLAYING') {
            engineRef.current.chooseJunctionDirection('LEFT');
          }
          break;
        case '2':
          if (gameState === 'PLAYING') {
            engineRef.current.chooseJunctionDirection('STRAIGHT');
          }
          break;
        case '3':
          if (gameState === 'PLAYING') {
            engineRef.current.chooseJunctionDirection('RIGHT');
          }
          break;
        case 'u':
        case 'U':
          if (gameState === 'PLAYING') {
            engineRef.current.chooseJunctionDirection('UTURN');
          }
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          engineRef.current.moveLeft();
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          engineRef.current.moveRight();
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
        case ' ':
          if (gameState === 'MAIN_MENU') {
            handleStartRun();
          } else {
            engineRef.current.jump();
          }
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          engineRef.current.slide();
          break;
        case 'Escape':
        case 'p':
        case 'P':
          if (gameState === 'PLAYING') {
            engineRef.current.pauseGame();
          } else if (gameState === 'PAUSED') {
            engineRef.current.resumeGame();
          }
          break;
        case 'Enter':
          if (gameState === 'PAUSED') {
            engineRef.current.resumeGame();
          } else if (gameState === 'GAME_OVER') {
            if (lastSummary?.mode === 'BATTLE') {
              engineRef.current.startExploreMode();
            } else {
              engineRef.current.setRoutePreference(selectedRouteId, lockSelectedRoute);
              engineRef.current.startRun();
            }
          }
          break;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!engineRef.current || gameState !== 'EXPLORING') return;
      switch (e.key) {
        case 'w':
        case 'W':
        case 'ArrowUp':
          engineRef.current.setExploreInput('forward', false);
          break;
        case 's':
        case 'S':
        case 'ArrowDown':
          engineRef.current.setExploreInput('backward', false);
          break;
        case 'a':
        case 'A':
        case 'ArrowLeft':
          engineRef.current.setExploreInput('left', false);
          break;
        case 'd':
        case 'D':
        case 'ArrowRight':
          engineRef.current.setExploreInput('right', false);
          break;
        case 'Shift':
          engineRef.current.setExploreInput('sprint', false);
          break;
        case 'q':
        case 'Q':
          engineRef.current.setExploreInput('camLeft', false);
          break;
        case 'c':
        case 'C':
          engineRef.current.setExploreInput('camRight', false);
          break;
        case 'b':
        case 'B':
          engineRef.current.setExploreBlocking(false);
          break;
      }
    };

    const handleWindowBlur = () => {
      engineRef.current?.resetExploreInput();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [gameState, lastSummary, selectedRouteId, lockSelectedRoute, isShopOpen, isCharSelectOpen, isRouteSelectOpen, isSettingsOpen, isRemixOpen, isDocsOpen, isAuthOpen]);

  // Pointer Drag Screen Steering & Orbit Camera + Click Attack / Right-Click Block in Battle World
  const handlePointerDown = (e: React.PointerEvent) => {
    if (gameState !== 'EXPLORING') return;
    if ((e.target as HTMLElement | null)?.closest('button, input, textarea, select')) return;
    if (orbitDragRef.current.active) return;
    if (e.button === 2) {
      engineRef.current?.setExploreBlocking(true);
    }
    orbitDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      button: e.button,
      isTouch: e.pointerType === 'touch',
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (
      gameState !== 'EXPLORING' ||
      !orbitDragRef.current.active ||
      orbitDragRef.current.pointerId !== e.pointerId ||
      !engineRef.current
    ) {
      return;
    }
    const mult = orbitDragRef.current.isTouch ? 1.55 : 1.0;
    const dx = (e.clientX - orbitDragRef.current.lastX) * mult;
    const dy = (e.clientY - orbitDragRef.current.lastY) * mult;
    orbitDragRef.current.lastX = e.clientX;
    orbitDragRef.current.lastY = e.clientY;
    engineRef.current.orbitExploreCamera(dx, dy);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!orbitDragRef.current.active || orbitDragRef.current.pointerId !== e.pointerId) return;
    if (gameState === 'EXPLORING') {
      if (orbitDragRef.current.button === 2 || e.button === 2) {
        engineRef.current?.setExploreBlocking(false);
      } else if (orbitDragRef.current.button === 0 && !orbitDragRef.current.isTouch) {
        const moved = Math.hypot(
          e.clientX - orbitDragRef.current.startX,
          e.clientY - orbitDragRef.current.startY
        );
        if (moved < 7) {
          engineRef.current?.triggerExploreAttack(false);
        }
      }
    }
    orbitDragRef.current.active = false;
    orbitDragRef.current.pointerId = null;
  };

  // Touch Gesture Listeners (Instant early-fire swipe detection for crisp Runner Mode feel)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (gameState !== 'PLAYING') return;
    if ((e.target as HTMLElement | null)?.closest('button, input, textarea, select')) return;
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !engineRef.current || gameState !== 'PLAYING') return;
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    const deadZone = 28 / saveData.settings.swipeSensitivity;
    if (Math.abs(dx) < deadZone && Math.abs(dy) < deadZone) return;

    touchStartRef.current = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) engineRef.current.moveRight();
      else engineRef.current.moveLeft();
    } else {
      if (dy > 0) engineRef.current.slide();
      else engineRef.current.jump();
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current || !engineRef.current || gameState !== 'PLAYING') return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    const deadZone = 24 / saveData.settings.swipeSensitivity;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > deadZone) {
        engineRef.current.moveRight();
      } else if (dx < -deadZone) {
        engineRef.current.moveLeft();
      }
    } else {
      if (dy > deadZone) {
        engineRef.current.slide();
      } else if (dy < -deadZone) {
        engineRef.current.jump();
      }
    }
  };

  // Actions
  const handleStartRun = useCallback(() => {
    engineRef.current?.setRoutePreference(selectedRouteId, lockSelectedRoute);
    engineRef.current?.startRun();
  }, [selectedRouteId, lockSelectedRoute]);

  const handleSelectRoute = useCallback((routeId: RunnerRouteId | null, lockRoute: boolean) => {
    setSelectedRouteId(routeId);
    setLockSelectedRoute(Boolean(routeId && lockRoute));
    engineRef.current?.setRoutePreference(routeId, lockRoute);
  }, []);

  const handleApplyAndPlayRoute = useCallback(
    (routeId: RunnerRouteId | null, lockRoute: boolean) => {
      setSelectedRouteId(routeId);
      setLockSelectedRoute(Boolean(routeId && lockRoute));
      setIsRouteSelectOpen(false);
      if (gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'COUNTDOWN') {
        engineRef.current?.switchRouteMidRun(routeId, lockRoute);
        if (gameState === 'PAUSED') {
          engineRef.current?.resumeGame();
        }
      } else {
        engineRef.current?.setRoutePreference(routeId, lockRoute);
        engineRef.current?.startRun();
      }
    },
    [gameState]
  );

  const handleStartExplore = useCallback(() => {
    engineRef.current?.startExploreMode();
  }, []);

  const handleCycleTimeOfDay = useCallback(() => {
    engineRef.current?.cycleTimeOfDayPreset();
  }, []);

  const handleCycleWeather = useCallback(() => {
    engineRef.current?.cycleWeatherPreset();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
  }, []);

  const handleMainMenu = useCallback(() => {
    engineRef.current?.returnToMainMenu();
  }, []);

  const handleSelectCharacter = useCallback((charId: string) => {
    SaveManager.selectCharacter(charId);
    const char = INITIAL_CHARACTERS.find((c) => c.id === charId) || INITIAL_CHARACTERS[0];
    setActiveChar(char);
    engineRef.current?.setCharacter(char);
    const updated = { ...SaveManager.getSave() };
    setSaveData(updated);
    AuthService.syncSaveData(updated);
  }, []);

  const handleUnlockCharacter = useCallback((charDef: CharacterDef) => {
    if (SaveManager.unlockCharacter(charDef)) {
      setActiveChar(charDef);
      engineRef.current?.setCharacter(charDef);
      const updated = { ...SaveManager.getSave() };
      setSaveData(updated);
      AuthService.syncSaveData(updated);
    }
  }, []);

  const handlePurchaseUpgrade = useCallback((upgradeId: 'magnet' | 'shield' | 'boost' | 'coinMultiplier') => {
    if (SaveManager.purchaseUpgrade(upgradeId)) {
      const updated = { ...SaveManager.getSave() };
      setSaveData(updated);
      engineRef.current?.setUpgrades(updated.upgrades);
      SoundEffects.playPowerUp();
      AuthService.syncSaveData(updated);
    }
  }, []);

  const handleUpdateSettings = useCallback((newSettings: Partial<SaveData['settings']>) => {
    SaveManager.updateSettings(newSettings);
    const updated = { ...SaveManager.getSave() };
    setSaveData(updated);

    SoundEffects.setMuted(updated.settings.isMuted);
    SoundEffects.setSfxVolume(updated.settings.soundVolume);
    SoundEffects.setMusicVolume(updated.settings.musicVolume);
    if (newSettings.remixId) {
      SoundEffects.setRemix(newSettings.remixId, true);
    }
    engineRef.current?.setSensitivity(updated.settings.swipeSensitivity);
    if (newSettings.graphicsQuality) {
      engineRef.current?.setGraphicsQuality(newSettings.graphicsQuality);
    }
    AuthService.syncSaveData(updated);
  }, []);

  const handleSelectRemix = useCallback(
    (remixId: RemixId) => {
      handleUpdateSettings({ remixId, isMuted: false });
    },
    [handleUpdateSettings]
  );

  const handleResetData = useCallback(() => {
    SaveManager.resetAllProgress();
    const fresh = { ...SaveManager.getSave() };
    setSaveData(fresh);
    const defChar = INITIAL_CHARACTERS[0];
    setActiveChar(defChar);
    engineRef.current?.setCharacter(defChar);
    engineRef.current?.setUpgrades(fresh.upgrades);
    engineRef.current?.setBestRecords(fresh.highScore, fresh.bestDistance);
    AuthService.syncSaveData(fresh);
  }, []);

  const handleToggleMute = useCallback(() => {
    handleUpdateSettings({ isMuted: !saveData.settings.isMuted });
  }, [saveData.settings.isMuted, handleUpdateSettings]);

  const handleOpenAuth = useCallback((mode: 'login' | 'register') => {
    setAuthInitialMode(mode);
    setIsAuthOpen(true);
  }, []);

  const handleAuthSuccess = useCallback((user: AuthUser) => {
    setCurrentUser(user);
    const merged = SaveManager.mergeCloudSave(user.saveData);
    setSaveData({ ...merged });
    const char = INITIAL_CHARACTERS.find((c) => c.id === merged.selectedCharacterId) || INITIAL_CHARACTERS[0];
    setActiveChar(char);
    engineRef.current?.setCharacter(char);
    engineRef.current?.setUpgrades(merged.upgrades);
    engineRef.current?.setBestRecords(merged.highScore, merged.bestDistance);
    AuthService.syncSaveData(merged);
    setIsAuthOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    setCurrentUser(null);
    setIsAuthOpen(false);
  }, []);

  const activeRemixTrack =
    REMIX_TRACKS.find((r) => r.id === saveData.settings.remixId) || REMIX_TRACKS[0];

  const isAnyModalOpen =
    isShopOpen ||
    isCharSelectOpen ||
    isRouteSelectOpen ||
    isSettingsOpen ||
    isRemixOpen ||
    isDocsOpen ||
    isAuthOpen;
  const lockTouchGestures = !isAnyModalOpen && (gameState === 'PLAYING' || gameState === 'EXPLORING');

  return (
    <div
      className={`fixed inset-0 w-full h-full overflow-hidden bg-slate-950 font-sans select-none ${
        lockTouchGestures ? 'touch-none' : 'touch-pan-y'
      }`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onContextMenu={(e) => {
        if (gameState === 'EXPLORING') e.preventDefault();
      }}
    >
      {/* Three.js Isolated Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0 w-full h-full" />

      {/* Main Menu UI */}
      {gameState === 'MAIN_MENU' && (
        <MainMenu
          saveData={saveData}
          activeCharacter={activeChar}
          currentUser={currentUser}
          skyTimeLabel={skyStatus.label}
          skyPreset={skyStatus.preset}
          isNight={skyStatus.isNight}
          weatherLabel={weatherStatus.label}
          weatherPreset={weatherStatus.preset}
          isRaining={weatherStatus.isRaining}
          onStartRun={handleStartRun}
          onStartExplore={handleStartExplore}
          onCycleTimeOfDay={handleCycleTimeOfDay}
          onCycleWeather={handleCycleWeather}
          onOpenShop={() => setIsShopOpen(true)}
          onOpenCharacters={() => setIsCharSelectOpen(true)}
          onOpenRoutes={() => setIsRouteSelectOpen(true)}
          selectedRouteLabel={
            selectedRouteId
              ? `${RUNNER_ROUTE_META[selectedRouteId].routeName}${lockSelectedRoute ? ' (Only)' : ''}`
              : `All ${RUNNER_ROUTE_ORDER.length} Routes (Auto)`
          }
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenDocs={() => setIsDocsOpen(true)}
          onOpenAuth={handleOpenAuth}
          onToggleMute={handleToggleMute}
          activeRemixLabel={activeRemixTrack.shortName}
          onOpenRemix={() => setIsRemixOpen(true)}
        />
      )}

      {/* Battle World Open-World HUD */}
      {gameState === 'EXPLORING' && (
        <ExploreHUD
          exploreState={exploreState}
          totalVaultCoins={saveData.totalCoins}
          onCycleTimeOfDay={handleCycleTimeOfDay}
          onCycleWeather={handleCycleWeather}
          onToggleSprint={() => engineRef.current?.toggleExploreSprint()}
          onSetSprintMode={(sprinting) => engineRef.current?.setExploreSprintMode(sprinting)}
          onInteract={() => engineRef.current?.triggerExploreInteract()}
          onJump={() => engineRef.current?.exploreJump()}
          onAttack={(isSpecial) => engineRef.current?.triggerExploreAttack(Boolean(isSpecial))}
          onBlockChange={(blocking) => engineRef.current?.setExploreBlocking(blocking)}
          onOpenCharacters={() => setIsCharSelectOpen(true)}
          onSwitchToRunner={handleStartRun}
          onMainMenu={handleMainMenu}
          activeRemixLabel={activeRemixTrack.shortName}
          onOpenRemix={() => setIsRemixOpen(true)}
          onInputChange={(k, pressed) => engineRef.current?.setExploreInput(k, pressed)}
        />
      )}

      {/* Countdown Overlay */}
      {gameState === 'COUNTDOWN' && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl bg-red-950/90 border border-red-500/70 text-red-200 text-xs md:text-sm font-black tracking-widest uppercase shadow-xl flex items-center gap-3">
            <img
              src="/assets/aistudio/images_7f69d6c1.jpg"
              alt="Shadow Beast"
              className="w-9 h-9 rounded-xl object-cover border border-red-400 shadow"
            />
            <span>DANGEROUS BEAST ATTACKING! ESCAPE!</span>
          </div>
          <div className="text-7xl md:text-9xl font-black text-amber-400 drop-shadow-[0_0_24px_rgba(245,158,11,0.65)]">
            {countdownNum}
          </div>
        </div>
      )}

      {/* Runner In-Game HUD */}
      {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
        <HUD
          score={stats.score}
          distance={stats.distance}
          coins={stats.coins}
          speed={stats.speed}
          activeCharacter={activeChar}
          powerUps={activePowerUps}
          beastState={beastState}
          routeInfo={routeInfo}
          skyTimeLabel={skyStatus.label}
          isNight={skyStatus.isNight}
          onCycleTimeOfDay={handleCycleTimeOfDay}
          onOpenCharacters={() => {
            if (gameState === 'PLAYING') {
              engineRef.current?.pauseGame();
            }
            setIsCharSelectOpen(true);
          }}
          onOpenRoutes={() => {
            if (gameState === 'PLAYING') {
              engineRef.current?.pauseGame();
            }
            setIsRouteSelectOpen(true);
          }}
          activeRemixLabel={activeRemixTrack.shortName}
          onOpenRemix={() => setIsRemixOpen(true)}
          onPause={handlePause}
          onMoveLeft={() => engineRef.current?.moveLeft()}
          onMoveRight={() => engineRef.current?.moveRight()}
          onJump={() => engineRef.current?.jump()}
          onSlide={() => engineRef.current?.slide()}
        />
      )}

      {/* Pause Menu Modal */}
      {gameState === 'PAUSED' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleRestart}
          onMainMenu={handleMainMenu}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenCharacters={() => setIsCharSelectOpen(true)}
          onOpenRoutes={() => setIsRouteSelectOpen(true)}
        />
      )}

      {/* Game Over Modal */}
      {gameState === 'GAME_OVER' && lastSummary && (
        <GameOverModal
          summary={lastSummary}
          bestScore={saveData.highScore}
          bestDistance={saveData.bestDistance}
          onRetry={lastSummary.mode === 'BATTLE' ? handleStartExplore : handleStartRun}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Sub-Modals */}
      {isShopOpen && (
        <ShopModal
          saveData={saveData}
          onClose={() => setIsShopOpen(false)}
          onPurchase={handlePurchaseUpgrade}
        />
      )}

      {isCharSelectOpen && (
        <CharacterSelectModal
          saveData={saveData}
          activeCharacterId={activeChar.id}
          onClose={() => setIsCharSelectOpen(false)}
          onSelect={handleSelectCharacter}
          onUnlock={handleUnlockCharacter}
        />
      )}

      {isRouteSelectOpen && (
        <RouteSelectModal
          selectedRouteId={selectedRouteId}
          lockRoute={lockSelectedRoute}
          isMidRun={gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'COUNTDOWN'}
          onSelectRoute={handleSelectRoute}
          onPlayNow={handleApplyAndPlayRoute}
          onClose={() => setIsRouteSelectOpen(false)}
        />
      )}

      {isSettingsOpen && (
        <SettingsModal
          saveData={saveData}
          onClose={() => setIsSettingsOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onResetData={handleResetData}
        />
      )}

      {isRemixOpen && (
        <RemixModal
          activeRemixId={saveData.settings.remixId || 'JUNGLE_BASS'}
          musicVolume={saveData.settings.musicVolume}
          isMuted={saveData.settings.isMuted}
          onSelectRemix={handleSelectRemix}
          onChangeMusicVolume={(vol) => handleUpdateSettings({ musicVolume: vol })}
          onToggleMute={handleToggleMute}
          onClose={() => setIsRemixOpen(false)}
        />
      )}

      {isDocsOpen && <DocsViewerModal onClose={() => setIsDocsOpen(false)} />}

      {isAuthOpen && (
        <AuthModal
          currentUser={currentUser}
          saveData={saveData}
          initialMode={authInitialMode}
          onClose={() => setIsAuthOpen(false)}
          onAuthSuccess={handleAuthSuccess}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
