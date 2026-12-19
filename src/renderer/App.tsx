import React, { useState } from 'react'
import Sidebar, { menuTabId } from './components/Sidebar'
import EditMobTypes from './components/EditMobTypes'
import EditAppearances from './components/EditAppearances'
import EditItems from './components/EditItems'
import EditNPCs from './components/EditNPCs'
import EditMobTypeModal from './components/EditMobTypeModal'
import EditItemModal from './components/EditItemModal'
import EditNPCModal from './components/EditNPCModal'
import EditObjectTypeModal from './components/EditObjectTypeModal'
import EditMobAppearanceModal from './components/EditMobAppearanceModal'
import EditItemAppearanceModal from './components/EditItemAppearanceModal'
import EditObjectTypes from './components/EditObjectTypes'
import EditScenario from './components/EditScenario'
import EditCutscenes from './components/EditCutscenes'
import EditCutsceneModal from './components/EditCutsceneModal'
import EditWorld from './components/EditWorld'
import EditTilesets from './components/EditTilesets'
import EditAssets from './components/EditAssets'
import EditAssetModal from './components/EditAssetModal'
import EditProjectInfo from './components/EditProjectInfo'
import Quickstart from './components/Quickstart'
import ProjectLoader from './components/ProjectLoader'
import TileMapEditor from './components/TileMapEditor'
import { useProject } from './ProjectContext'
import { useAlert } from './AlertContext'
import { ProjectData } from './types/GeneralEntityTypes'
import { ScenarioPosition } from './types/ScenarioEntityTypes'

// Where each save group's data lives on disk. 'project-info' is handled separately
// since it writes to the project's own filePath rather than a project-relative file.
const SAVE_TARGETS: Record<string, (project: any, data: ProjectData['data']) => { file: string; payload: any }> = {
    mobTypes: (project, data) => ({ file: project.mobTypesFile, payload: data.mobTypes }),
    appearances: (project, data) => ({ file: project.appearancesFile, payload: data.appearances }),
    items: (project, data) => ({ file: project.itemsFile, payload: data.items }),
    npcs: (project, data) => ({ file: project.npcsFile, payload: data.npcs }),
    objectTypes: (project, data) => ({ file: project.objectTypesFile || 'data/objectTypes.json', payload: data.objectTypes }),
    assets: (project, data) => ({ file: project.assetsFile || 'data/assets.json', payload: { assets: data.assets || [] } }),
    scenario: (project, data) => ({ file: project.scenarioFile || 'data/scenario.json', payload: data.scenario }),
}

function App() {
  const { projectData, setProjectData } = useProject();
  const showAlert = useAlert();
  const [activeTab, setActiveTab] = useState<menuTabId>('quickstart')
  const [selectedTilesetIndex, setSelectedTilesetIndex] = useState<number | null>(null)
  // The cell of the chunk open in the map editor
  const [selectedChunkPos, setSelectedChunkPos] = useState<{ x: number, y: number } | null>(null)
  const [showNewProjectLoader, setShowNewProjectLoader] = useState(false)
  const [buildStatus, setBuildStatus] = useState<string | null>(null)

  
  const [editingItem, setEditingItem] = useState<any | null>(null)
  const [editIndex, setEditIndex] = useState<number>(-1)
  const [editingSubtype, setEditingSubtype] = useState<'mobs' | 'items' | null>(null)

  // Several tabs (scenario/cutscenes/world-maps/map-editor) all write the same
  // scenario.json, so "pending changes" is tracked per save target, not per tab.
  const [dirtyGroups, setDirtyGroups] = useState<Record<string, boolean>>({})
  const getSaveGroup = (tab: menuTabId): string => {
      if (tab === 'scenario' || tab === 'cutscenes' || tab === 'world-maps' || tab === 'map-editor') return 'scenario';
      return tab;
  }
  const markDirty = (tab: menuTabId) => {
      setDirtyGroups(prev => ({ ...prev, [getSaveGroup(tab)]: true }));
  }

  React.useEffect(() => {
    const cleanupMenu = window.electron.onMenuAction((action) => {
      if (action === 'new-project') {
        handleNewProject()
      } else if (action === 'load-project') {
        handleOpenProject()
      } else if (action === 'project-info') {
        if (projectData) handleSelectTab('project-info')
      } else if (action === 'run-project') {
        if (projectData) handleRunProject()
      } else if (action === 'build-project') {
        if (projectData) handleBuildProject()
      } else if (action === 'quickstart') {
        handleSelectTab('quickstart')
      }
    })

    const cleanupStatus = window.electron.onBuildStatus((status) => {
      setBuildStatus(status)
    })

    return () => {
      cleanupMenu()
      cleanupStatus()
    }
  }, [projectData])

  const handleOpenProject = async (filePath?: string) => {
    const data = await window.electron.openProject(filePath)
    if (data) {
      setProjectData(data as ProjectData)
      setShowNewProjectLoader(false)
    }
  }

  const handleNewProject = () => {
    setProjectData(null)
    setShowNewProjectLoader(true)
  }

  const handleRunProject = async () => {
    if (!projectData) return;
    const { filePath } = projectData;
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    const projectDir = filePath.substring(0, lastSlash);

    try {
        await window.electron.runProject(projectDir, projectData.project.runtimeCode);
    } catch (e) {
        console.error('Run project error:', e);
        showAlert(`Failed to run project: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const handleBuildProject = async () => {
    if (!projectData) return;
    const { filePath } = projectData;
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    const projectDir = filePath.substring(0, lastSlash);
    const projectName = projectData.project.projectName || filePath.split(/[/\\]/).pop()?.replace('.arthurian', '') || 'Untitled';

    try {
        const resultPath = await window.electron.buildProject(projectDir, projectData.project.runtimeCode, projectName, projectData.project.projectVersion, projectData.project.iconFile);
        if (resultPath) {
            showAlert(`Project built successfully at:\n${resultPath}`);
        }
    } catch (e) {
        console.error('Build project error:', e);
        showAlert(`Failed to build project: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
        setBuildStatus(null);
    }
  }

  // Saves every pending group at once (everything but the Map Editor, which has its
  // own save flow), not just whatever tab happens to be active.
  const handleSave = async () => {
    if (!projectData) return;
    const dirtyKeys = Object.keys(dirtyGroups).filter(group => dirtyGroups[group]);
    if (dirtyKeys.length === 0) return;

    const { filePath, project, data } = projectData;
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    const projectDir = filePath.substring(0, lastSlash);
    const sep = projectDir.includes('/') ? '/' : '\\';

    for (const group of dirtyKeys) {
        if (group === 'project-info') {
            await window.electron.saveData(filePath, project);
        } else if (SAVE_TARGETS[group]) {
            const { file, payload } = SAVE_TARGETS[group](project, data);
            await window.electron.saveData(projectDir + sep + file, payload);
        }
    }

    setDirtyGroups({});
    showAlert('Saved!');
  }

  const handleEditItem = (item: any, index: number, subtype?: 'mobs' | 'items') => {
    setEditingItem({ ...item })
    setEditIndex(index)
    setEditingSubtype(subtype || null)
  }

  const handleAddItem = (subtype?: 'mobs' | 'items', initialData: any = {}) => {
    setEditingItem(initialData)
    setEditIndex(-1)
    setEditingSubtype(subtype || null)
  }

  // Tilesets are a derived view over spritesheet assets, so "editing" one means editing
  // its backing asset entry. Tilesets are always derived from the project's own assets,
  // so the entry is guaranteed to be there.
  const handleEditTilesetAsset = (tilesetId: string) => {
    if (!projectData) return;
    const ownAssets = projectData.data.assets || [];
    const ownIndex = ownAssets.findIndex(a => a.key === tilesetId);
    if (ownIndex < 0) return;
    setActiveTab('assets');
    handleEditItem(ownAssets[ownIndex], ownIndex);
  }

  const handleOpenMapEditor = (x: number, y: number) => {
    setSelectedChunkPos({ x, y });
    setActiveTab('map-editor');
  }

  const handleDeleteItem = (index: number, subtype?: 'mobs' | 'items') => {
    if (!projectData) return;
    const newData = { ...projectData };
    if (activeTab === 'items') {
      const currentList = [...newData.data.items];
      currentList.splice(index, 1);
      newData.data.items = currentList;
    } else if (activeTab === 'mobTypes') {
      const currentList = [...newData.data.mobTypes];
      currentList.splice(index, 1);
      newData.data.mobTypes = currentList;
    } else if (activeTab === 'npcs') {
      const currentList = [...newData.data.npcs];
      currentList.splice(index, 1);
      newData.data.npcs = currentList;
    } else if (activeTab === 'objectTypes') {
      const currentList = [...newData.data.objectTypes];
      currentList.splice(index, 1);
      newData.data.objectTypes = currentList;
    } else if (activeTab === 'assets') {
      const currentList = [...(newData.data.assets || [])];
      currentList.splice(index, 1);
      newData.data.assets = currentList;
    } else if (activeTab === 'cutscenes') {
      const sceneIds = Object.keys(newData.data.scenario.scenes);
      const targetId = sceneIds[index];
      const newScenes = { ...newData.data.scenario.scenes };
      delete newScenes[targetId];
      newData.data.scenario = { ...newData.data.scenario, scenes: newScenes };
    } else if (activeTab === 'appearances' && selectedTilesetIndex !== null && subtype) {
      const tilesetId = projectData.data.tilesets[selectedTilesetIndex].id;
      
      const otherAppearances = newData.data.appearances.filter(a => a.tileset !== tilesetId);
      const matchingAppearances = newData.data.appearances.filter(a => a.tileset === tilesetId);
      const consolidated = {
          tileset: tilesetId,
          mobs: matchingAppearances.flatMap(a => a.mobs || []),
          items: matchingAppearances.flatMap(a => a.items || [])
      };

      if (subtype === 'mobs') {
          const list = [...consolidated.mobs];
          list.splice(index, 1);
          consolidated.mobs = list;
      } else {
          const list = [...consolidated.items];
          list.splice(index, 1);
          consolidated.items = list;
      }
      
      newData.data.appearances = [...otherAppearances, consolidated];
    }
    setProjectData(newData);
    markDirty(activeTab);
  }

  const saveEdit = () => {
    if (!projectData) return;
    const newData = { ...projectData }

    if (activeTab === 'mobTypes') {
        const currentList = [...newData.data.mobTypes];
        if (editIndex >= 0) {
            currentList[editIndex] = editingItem
        } else {
            currentList.push(editingItem)
        }
        newData.data.mobTypes = currentList;
    } else if (activeTab === 'items') {
        const currentList = [...newData.data.items];
        if (editIndex >= 0) {
            currentList[editIndex] = editingItem
        } else {
            currentList.push(editingItem)
        }
        newData.data.items = currentList;
    } else if (activeTab === 'npcs') {
        const currentList = [...newData.data.npcs];
        if (editIndex >= 0) {
            currentList[editIndex] = editingItem
        } else {
            currentList.push(editingItem)
        }
        newData.data.npcs = currentList;
    } else if (activeTab === 'objectTypes') {
        const currentList = [...newData.data.objectTypes];
        if (editIndex >= 0) {
            currentList[editIndex] = editingItem
        } else {
            currentList.push(editingItem)
        }
        newData.data.objectTypes = currentList;
    } else if (activeTab === 'assets') {
        const currentList = [...(newData.data.assets || [])];
        if (editIndex >= 0) {
            currentList[editIndex] = editingItem
        } else {
            currentList.push(editingItem)
        }
        newData.data.assets = currentList;
    } else if (activeTab === 'cutscenes') {
        const newScenes = { ...newData.data.scenario.scenes };
        if (editIndex >= 0) {
            const oldId = Object.keys(newData.data.scenario.scenes)[editIndex];
            if (oldId !== editingItem.id) {
                delete newScenes[oldId];
                // Also update starting state if needed
                if (newData.data.scenario.startingState.scene === oldId) {
                    newData.data.scenario.startingState.scene = editingItem.id;
                }
            }
        }
        newScenes[editingItem.id] = editingItem.lines;
        newData.data.scenario = { ...newData.data.scenario, scenes: newScenes };
    } else if (activeTab === 'appearances' && selectedTilesetIndex !== null && editingSubtype) {
        const tilesetId = projectData.data.tilesets[selectedTilesetIndex].id;
        
        const otherAppearances = newData.data.appearances.filter(a => a.tileset !== tilesetId);
        const matchingAppearances = newData.data.appearances.filter(a => a.tileset === tilesetId);
        const consolidated = {
            tileset: tilesetId,
            mobs: matchingAppearances.flatMap(a => a.mobs || []),
            items: matchingAppearances.flatMap(a => a.items || [])
        };
        
        if (editingSubtype === 'mobs') {
            const list = [...consolidated.mobs];
            if (editIndex >= 0) list[editIndex] = editingItem;
            else list.push(editingItem);
            consolidated.mobs = list;
        } else {
            const list = [...consolidated.items];
            if (editIndex >= 0) list[editIndex] = editingItem;
            else list.push(editingItem);
            consolidated.items = list;
        }
        
        newData.data.appearances = [...otherAppearances, consolidated];
    }
    
    setProjectData(newData)
    markDirty(activeTab)
    setEditingItem(null)
    setEditingSubtype(null)
  }

  const handleUpdateScenario = (updated: ProjectData['data']['scenario']) => {
      if (!projectData) return;
      setProjectData({ ...projectData, data: { ...projectData.data, scenario: updated } });
      markDirty(activeTab);
  }

  const handleCreateChunk = (x: number, y: number, filename: string) => {
      if (!projectData) return;
      const { scenario } = projectData.data;
      const isSameCell = (m: { x: number, y: number }) => m.x === x && m.y === y;
      // A chunk without a map file may already be there
      const maps = scenario.maps.some(isSameCell)
          ? scenario.maps.map(m => isSameCell(m) ? { ...m, filename } : m)
          : [...scenario.maps, { name: '', filename, x, y }];
      handleUpdateScenario({ ...scenario, maps });
  }

  const handleSetPlayerStart = (position?: ScenarioPosition) => {
      if (!projectData) return;
      const { scenario } = projectData.data;
      handleUpdateScenario({ ...scenario, startingState: { ...scenario.startingState, position } });
  }

  const handleSelectTab = (tab: menuTabId) => {
      setActiveTab(tab);
      if (tab !== 'appearances') setSelectedTilesetIndex(null);
      if (tab !== 'map-editor') setSelectedChunkPos(null);
  }

  const handleSelectTileset = (index: number) => {
      setActiveTab('appearances');
      setSelectedTilesetIndex(index);
  }

  if (!projectData) {
    return <ProjectLoader onOpen={handleOpenProject} initialShowNewProject={showNewProjectLoader} />
  }

  const projectDir = projectData.filePath.substring(0, Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\')));
  const selectedChunk = selectedChunkPos && projectData.data.scenario.maps.find(m => m.x === selectedChunkPos.x && m.y === selectedChunkPos.y);
  const hasPendingChanges = Object.values(dirtyGroups).some(Boolean);

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
        tilesets={projectData.data.tilesets}
        selectedTilesetIndex={selectedTilesetIndex}
        onSelectTab={handleSelectTab}
        onSelectTileset={handleSelectTileset}
        onRun={handleRunProject}
        onBuild={handleBuildProject}
        onSave={handleSave}
        saveLabel={hasPendingChanges ? 'Save*' : 'Save'}
        saveDisabled={!hasPendingChanges}
        projectInfo={{
          name: projectData.project.projectName || projectData.filePath.split(/[/\\]/).pop() || 'Untitled',
          path: projectDir
        }}
      />

      {activeTab === 'quickstart' ? (
          <Quickstart onNavigate={handleSelectTab} />
      ) : activeTab === 'project-info' ? (
          <EditProjectInfo onDirty={() => markDirty('project-info')} />
      ) : activeTab === 'scenario' ? (
          <EditScenario
            scenario={projectData.data.scenario}
            onUpdateScenario={handleUpdateScenario}
          />
      ) : activeTab === 'world-maps' ? (
          <EditWorld
            key={projectData.filePath}
            scenario={projectData.data.scenario}
            onUpdateScenario={handleUpdateScenario}
            onOpenMapEditor={handleOpenMapEditor}
          />
      ) : activeTab === 'cutscenes' ? (
          <EditCutscenes
            items={Object.entries(projectData.data.scenario.scenes).map(([id, lines]) => ({ id, lines }))}
            onAddItem={() => handleAddItem()}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'mobTypes' ? (
          <EditMobTypes
            items={projectData.data.mobTypes}
            onAddItem={() => handleAddItem()}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'items' ? (
          <EditItems
            items={projectData.data.items}
            onAddItem={() => handleAddItem()}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'npcs' ? (
          <EditNPCs
            items={projectData.data.npcs}
            onAddItem={() => handleAddItem()}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'objectTypes' ? (
          <EditObjectTypes
            items={projectData.data.objectTypes}
            onAddItem={() => handleAddItem()}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'tilesets' ? (
          <EditTilesets
            items={projectData.data.tilesets}
            onEditAsset={handleEditTilesetAsset}
          />
      ) : activeTab === 'assets' ? (
          <EditAssets
            items={projectData.data.assets || []}
            onAddItem={() => handleAddItem(undefined, { type: 'image', key: '', url: '' })}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'map-editor' ? (
          selectedChunk?.filename ? (
            <TileMapEditor
              key={projectData.filePath}
              chunk={selectedChunk}
              maps={projectData.data.scenario.maps}
              worldConfig={projectData.data.scenario.config}
              onOpenChunk={handleOpenMapEditor}
              onCreateChunk={handleCreateChunk}
              playerStart={projectData.data.scenario.startingState.position}
              onSetPlayerStart={handleSetPlayerStart}
            />
          ) : (
            <div className="main-area">Select a chunk in World to edit its map.</div>
          )
      ) : (
          <EditAppearances
            tilesetId={selectedTilesetIndex !== null ? projectData.data.tilesets[selectedTilesetIndex].id : null}
            onAddItem={handleAddItem}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      )}

      {editingItem && activeTab === 'mobTypes' && (
        <EditMobTypeModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'items' && (
        <EditItemModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'npcs' && (
        <EditNPCModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'objectTypes' && (
        <EditObjectTypeModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'cutscenes' && (
        <EditCutsceneModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'appearances' && editingSubtype === 'mobs' && selectedTilesetIndex !== null && (
        <EditMobAppearanceModal 
          editingItem={editingItem}
          editIndex={editIndex}
          tileset={projectData.data.tilesets[selectedTilesetIndex].id}
          onCancel={() => { setEditingItem(null); setEditingSubtype(null); }}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'appearances' && editingSubtype === 'items' && selectedTilesetIndex !== null && (
        <EditItemAppearanceModal 
          editingItem={editingItem}
          editIndex={editIndex}
          tileset={projectData.data.tilesets[selectedTilesetIndex].id}
          onCancel={() => { setEditingItem(null); setEditingSubtype(null); }}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {editingItem && activeTab === 'assets' && (
        <EditAssetModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
          onConfirm={saveEdit}
          onUpdateItem={setEditingItem}
        />
      )}

      {buildStatus && (
        <div className="modal-overlay" style={{ zIndex: 3000 }}>
          <div className="modal-content" style={{ width: '400px', textAlign: 'center', padding: '30px' }}>
            <div className="spinner" style={{ marginBottom: '20px' }}></div>
            <h3 style={{ marginBottom: '10px' }}>Building Standalone...</h3>
            <p style={{ color: '#888', fontSize: '0.9rem' }}>{buildStatus}</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
