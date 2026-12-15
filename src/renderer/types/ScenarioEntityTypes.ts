export interface ScenarioConfig {
  tileWidth: number;
  tileHeight: number;
  chunkSize: number;
  chunksWidth: number;
  chunksHeight: number;
  windowTitle: string;
  showSkybox?: boolean;
  showModeLabel?: boolean;
  showDebugInfo?: boolean;
}

export interface ScenarioPosition {
  x: number;
  y: number;
}

export interface ScenarioStartingPartyMember {
  id: string;
}

export interface ScenarioStartingState {
  player?: string;
  minuteOfDay: number;
  party: ScenarioStartingPartyMember[];
  scene: string;
  position: ScenarioPosition;
}

export interface ScenarioMap {
  name: string;
  filename: string;
  x: number;
  y: number;
}

export interface Scenario {
  config: ScenarioConfig;
  startingState: ScenarioStartingState;
  maps: ScenarioMap[];
  scenes: Record<string, string[]>;
}
