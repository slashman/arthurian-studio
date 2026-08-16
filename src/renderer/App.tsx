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
import EditWorldConfig from './components/EditWorldConfig'
import EditTilesets from './components/EditTilesets'
import EditTilesetModal from './components/EditTilesetModal'
import EditAssets from './components/EditAssets'
import EditAssetModal from './components/EditAssetModal'
import EditProjectInfo from './components/EditProjectInfo'
import Quickstart from './components/Quickstart'
import ProjectLoader from './components/ProjectLoader'
import TileMapEditor from './components/TileMapEditor'
import { useProject } from './ProjectContext'
import { ProjectData } from './types/GeneralEntityTypes'


function App() {
  const { projectData, setProjectData } = useProject();
  const [activeTab, setActiveTab] = useState<menuTabId>('quickstart')
  const [selectedTilesetIndex, setSelectedTilesetIndex] = useState<number | null>(null)
  const [selectedMap, setSelectedMap] = useState<string | null>(null)
  const [showNewProjectLoader, setShowNewProjectLoader] = useState(false)
  const [buildStatus, setBuildStatus] = useState<string | null>(null)

  
  const [editingItem, setEditingItem] = useState<any | null>(null)
  const [editIndex, setEditIndex] = useState<number>(-1)
  const [editingSubtype, setEditingSubtype] = useState<'mobs' | 'items' | null>(null)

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
        alert(`Failed to run project: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const handleBuildProject = async () => {
    if (!projectData) return;
    const { filePath } = projectData;
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    const projectDir = filePath.substring(0, lastSlash);
    const projectName = projectData.project.projectName || filePath.split(/[/\\]/).pop()?.replace('.arthurian', '') || 'Untitled';

    try {
        const resultPath = await window.electron.buildProject(projectDir, projectData.project.runtimeCode, projectName);
        if (resultPath) {
            alert(`Project built successfully at:\n${resultPath}`);
        }
    } catch (e) {
        console.error('Build project error:', e);
        alert(`Failed to build project: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
        setBuildStatus(null);
    }
  }

  const handleSave = async () => {
    if (!projectData) return;

    if (activeTab === 'project-info') {
        await window.electron.saveData(projectData.filePath, projectData.project)
        alert('Project configuration saved!')
        return
    }

    const { filePath, project } = projectData;
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    const projectDir = filePath.substring(0, lastSlash);
    
    let targetFileRelative = '';
    if (activeTab === 'mobTypes') targetFileRelative = project.mobTypesFile;
    else if (activeTab === 'appearances') targetFileRelative = project.appearancesFile;
    else if (activeTab === 'assets') targetFileRelative = project.assetsFile || 'data/assets.json';
    else if (activeTab === 'items') targetFileRelative = project.itemsFile;
    else if (activeTab === 'npcs') targetFileRelative = project.npcsFile;
    else if (activeTab === 'tilesets') targetFileRelative = project.tilesetsFile || 'data/tilesets.json';
    else if (activeTab === 'objectTypes') targetFileRelative = project.objectTypesFile || 'data/objectTypes.json';
    else if (activeTab === 'scenario' || activeTab === 'cutscenes' || activeTab === 'world-config' || activeTab === 'world-maps') targetFileRelative = project.scenarioFile || 'data/scenario.json';

    const fullPath = projectDir + (projectDir.includes('/') ? '/' : '\\') + targetFileRelative;
    
    const dataToSave = (activeTab === 'scenario' || activeTab === 'cutscenes' || activeTab === 'world-config' || activeTab === 'world-maps') 
        ? projectData.data.scenario 
        : activeTab === 'assets'
        ? { assets: projectData.data.assets || [] }
        : projectData.data[activeTab as keyof typeof projectData.data];
    await window.electron.saveData(fullPath, dataToSave)
    alert('Saved!')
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

  const handleOpenMapEditor = (filename: string) => {
    setSelectedMap(filename);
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
    } else if (activeTab === 'tilesets') {
      const currentList = [...newData.data.tilesets];
      currentList.splice(index, 1);
      newData.data.tilesets = currentList;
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
    } else if (activeTab === 'tilesets') {
        const currentList = [...newData.data.tilesets];
        if (editIndex >= 0) {
            currentList[editIndex] = editingItem
        } else {
            currentList.push(editingItem)
        }
        newData.data.tilesets = currentList;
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
    setEditingItem(null)
    setEditingSubtype(null)
  }

  const handleSelectTab = (tab: menuTabId) => {
      setActiveTab(tab);
      if (tab !== 'appearances') setSelectedTilesetIndex(null);
      if (tab !== 'map-editor') setSelectedMap(null);
  }

  const handleSelectTileset = (index: number) => {
      setActiveTab('appearances');
      setSelectedTilesetIndex(index);
  }

  if (!projectData) {
    return <ProjectLoader onOpen={handleOpenProject} initialShowNewProject={showNewProjectLoader} />
  }

  const projectDir = projectData.filePath.substring(0, Math.max(projectData.filePath.lastIndexOf('/'), projectData.filePath.lastIndexOf('\\')));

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
        projectInfo={{
          name: projectData.project.projectName || projectData.filePath.split(/[/\\]/).pop() || 'Untitled',
          path: projectDir
        }}
      />

      {activeTab === 'quickstart' ? (
          <Quickstart onNavigate={handleSelectTab} />
      ) : activeTab === 'project-info' ? (
          <EditProjectInfo onSave={handleSave} />
      ) : activeTab === 'scenario' ? (
          <EditScenario 
            scenario={projectData.data.scenario}
            onSave={handleSave}
            onUpdateScenario={(updated) => setProjectData({ ...projectData, data: { ...projectData.data, scenario: updated } })}
          />
      ) : activeTab === 'world-config' ? (
          <EditWorldConfig 
            scenario={projectData.data.scenario}
            onSave={handleSave}
            onUpdateScenario={(updated) => setProjectData({ ...projectData, data: { ...projectData.data, scenario: updated } })}
          />
      ) : activeTab === 'world-maps' ? (
          <EditWorld 
            scenario={projectData.data.scenario}
            onSave={handleSave}
            onUpdateScenario={(updated) => setProjectData({ ...projectData, data: { ...projectData.data, scenario: updated } })}
            onOpenMapEditor={handleOpenMapEditor}
          />
      ) : activeTab === 'cutscenes' ? (
          <EditCutscenes 
            items={Object.entries(projectData.data.scenario.scenes).map(([id, lines]) => ({ id, lines }))}
            onAddItem={() => handleAddItem()}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'mobTypes' ? (
          <EditMobTypes 
            items={projectData.data.mobTypes}
            onAddItem={() => handleAddItem()}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'items' ? (
          <EditItems 
            items={projectData.data.items}
            onAddItem={() => handleAddItem()}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'npcs' ? (
          <EditNPCs 
            items={projectData.data.npcs}
            onAddItem={() => handleAddItem()}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'objectTypes' ? (
          <EditObjectTypes 
            items={projectData.data.objectTypes}
            onAddItem={() => handleAddItem()}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'tilesets' ? (
          <EditTilesets 
            items={projectData.data.tilesets}
            onAddItem={() => handleAddItem()}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'assets' ? (
          <EditAssets 
            items={projectData.data.assets || []}
            onAddItem={() => handleAddItem(undefined, { type: 'image', key: '', url: '' })}
            onSave={handleSave}
            onEditItem={handleEditItem}
            onDeleteItem={handleDeleteItem}
          />
      ) : activeTab === 'map-editor' ? (
          <TileMapEditor filename={selectedMap || ''} />
      ) : (
          <EditAppearances 
            tilesetId={selectedTilesetIndex !== null ? projectData.data.tilesets[selectedTilesetIndex].id : null}
            onAddItem={handleAddItem}
            onSave={handleSave}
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

      {editingItem && activeTab === 'tilesets' && (
        <EditTilesetModal 
          editingItem={editingItem}
          editIndex={editIndex}
          onCancel={() => setEditingItem(null)}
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
