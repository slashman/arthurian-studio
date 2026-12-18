import React, { useState, useEffect } from 'react'
import { FolderOpen, FilePlus, ChevronRight } from 'lucide-react'
import { useAlert } from '../AlertContext'

interface ProjectLoaderProps {
  onOpen: (filePath?: string) => void;
  initialShowNewProject?: boolean;
}

interface Template {
  name: string;
  directory: string;
}

interface Runtime {
  name: string;
  directory: string;
}

const ProjectLoader: React.FC<ProjectLoaderProps> = ({ onOpen, initialShowNewProject = false }) => {
  const showAlert = useAlert();
  const [showNewProject, setShowNewProject] = useState(initialShowNewProject);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [runtimes, setRuntimes] = useState<Runtime[]>([]);
  const [recentProjects, setRecentProjects] = useState<string[]>([]);
  const [projectName, setProjectName] = useState('MyNewProject');
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [selectedRuntime, setSelectedRuntime] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const templatesData = await window.electron.getTemplates();
      setTemplates(templatesData.templates);
      if (templatesData.templates.length > 0) {
        setSelectedTemplate(templatesData.templates[0].directory);
      }

      const runtimesData = await window.electron.getRuntimes();
      setRuntimes(runtimesData.runtimes);
      if (runtimesData.runtimes.length > 0) {
        setSelectedRuntime(runtimesData.runtimes[0].code);
      }

      const recentData = await window.electron.getRecentProjects();
      setRecentProjects(recentData);
    };
    fetchData();
  }, []);

  const handleCreateProject = async () => {
    if (!selectedTemplate || !selectedRuntime) return;
    try {
        const result = await window.electron.createProject(projectName.trim(), selectedTemplate, selectedRuntime);
        if (!result) return;
        if (result.warnings.length > 0) {
            showAlert(`Created with warnings:\n\n${result.warnings.join('\n')}`);
        }
        onOpen(result.path);
    } catch (e) {
        showAlert(`Failed to create project: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  if (showNewProject) {
    return (
      <div className="main-area" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <div style={{ width: '400px', backgroundColor: '#2d2d2d', padding: '30px', borderRadius: '8px', border: '1px solid #454545' }}>
          <h2 style={{ marginBottom: '20px' }}>Create New Project</h2>
          
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', color: '#ccc' }}>Project Filename</label>
            <input 
              type="text" 
              value={projectName} 
              onChange={(e) => setProjectName(e.target.value)}
              style={{ width: '100%', padding: '8px', backgroundColor: '#3c3c3c', border: '1px solid #454545', color: 'white', borderRadius: '4px' }}
            />
            <div style={{ fontSize: '0.8rem', color: '#858585', marginTop: '4px' }}>
              Created in the folder you choose next if it's empty, or in a new subfolder with this name.
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', marginBottom: '8px', color: '#ccc' }}>Select Template</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {templates.map(t => (
                <div 
                  key={t.directory}
                  onClick={() => setSelectedTemplate(t.directory)}
                  style={{ 
                    padding: '10px', 
                    backgroundColor: selectedTemplate === t.directory ? '#007acc' : '#3c3c3c',
                    cursor: 'pointer',
                    borderRadius: '4px',
                    border: '1px solid #454545',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span>{t.name}</span>
                  {selectedTemplate === t.directory && <ChevronRight size={16} />}
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: '25px' }}>
            <label style={{ display: 'block', marginBottom: '8px', color: '#ccc' }}>Select Runtime</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {runtimes.map(r => (
                <div 
                  key={r.code}
                  onClick={() => setSelectedRuntime(r.code)}
                  style={{ 
                    padding: '10px', 
                    backgroundColor: selectedRuntime === r.code ? '#007acc' : '#3c3c3c',
                    cursor: 'pointer',
                    borderRadius: '4px',
                    border: '1px solid #454545',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span>{r.name}</span>
                  {selectedRuntime === r.code && <ChevronRight size={16} />}
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button 
              onClick={() => setShowNewProject(false)}
              className="secondary"
              style={{ padding: '8px 16px' }}
            >
              Cancel
            </button>
            <button 
              onClick={handleCreateProject}
              style={{ padding: '8px 16px' }}
            >
              Confirm & Create
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="main-area" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
      <div style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: '3rem', marginBottom: '10px' }}>Arthurian Studio</h1>
        <p style={{ color: '#858585', marginBottom: '40px', fontSize: '1.1rem' }}>Get started with your game project.</p>
        
        <div style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
          <button 
            onClick={() => onOpen()} 
            style={{ 
              padding: '20px 40px', 
              fontSize: '1.2rem', 
              display: 'flex', 
              flexDirection: 'column',
              alignItems: 'center', 
              gap: '15px',
              width: '200px'
            }}
          >
            <FolderOpen size={48} />
            <span>Open Project</span>
          </button>

          <button 
            onClick={() => setShowNewProject(true)} 
            className="secondary"
            style={{ 
              padding: '20px 40px', 
              fontSize: '1.2rem', 
              display: 'flex', 
              flexDirection: 'column',
              alignItems: 'center', 
              gap: '15px',
              width: '200px'
            }}
          >
            <FilePlus size={48} />
            <span>New Project</span>
          </button>
        </div>

        {recentProjects.length > 0 && (
          <div style={{ marginTop: '50px', maxWidth: '600px', margin: '50px auto 0 auto', textAlign: 'left' }}>
            <h3 style={{ borderBottom: '1px solid #333', paddingBottom: '10px', marginBottom: '15px', color: '#888', fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '1px' }}>Recent Projects</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
              {recentProjects.slice(0, 5).map((path) => (
                <div 
                  key={path}
                  onClick={() => onOpen(path)}
                  style={{ 
                    padding: '12px 16px', 
                    backgroundColor: '#2d2d2d', 
                    border: '1px solid #3c3c3c',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    transition: 'background-color 0.2s'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#3c3c3c'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#2d2d2d'}
                >
                  <FolderOpen size={18} color="#007acc" />
                  <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <span style={{ fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{path.split(/[/\\]/).pop()}</span>
                    <span style={{ fontSize: '0.75rem', color: '#666', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{path}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ProjectLoader
