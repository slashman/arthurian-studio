import React, { useState, useEffect } from 'react'
import { Plus, Trash2, Search } from 'lucide-react'
import mapObjectTypes from '../mapObjectTypes.json'
import { useProject } from '../ProjectContext'
import { useConfirm } from '../ConfirmContext'
import MobTypePickerModal from './MobTypePickerModal'
import ItemPickerModal from './ItemPickerModal'
import AppearancePickerModal from './AppearancePickerModal'
import NPCPickerModal from './NPCPickerModal'

export interface MapObject {
    id: number;
    name: string;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    gid: number;
    rotation: number;
    visible: boolean;
    properties?: Record<string, any>;
    propertytypes?: Record<string, string>;
}

interface EditMapObjectModalProps {
    object: MapObject;
    tilesets: any[];
    onCancel: () => void;
    onConfirm: (updated: MapObject) => void;
    onDelete?: (id: number) => void;
    isNew?: boolean;
    layerCategory?: string | null;
}

const EditMapObjectModal: React.FC<EditMapObjectModalProps> = ({ 
    object, 
    tilesets,
    onCancel, 
    onConfirm,
    onDelete,
    isNew = false,
    layerCategory = null
}) => {
    const { projectData } = useProject();
    const confirm = useConfirm();
    const availableTypes = layerCategory
        ? mapObjectTypes.types.filter(t => t.category === layerCategory)
        : mapObjectTypes.types;

    const [isMobPickerOpen, setIsMobPickerOpen] = useState(false);
    const [isItemPickerOpen, setIsItemPickerOpen] = useState(false);
    const [isAppearancePickerOpen, setIsAppearancePickerOpen] = useState(false);
    const [isNPCPickerOpen, setIsNPCPickerOpen] = useState(false);
    const [activePropName, setActivePropName] = useState<string | null>(null);

    const getPropertyType = (val: any) => {
        if (typeof val === 'boolean') return 'bool';
        if (typeof val === 'number') return 'int';
        return 'string';
    };

    const prefillProperties = (type: string, currentObject: MapObject) => {
        const typeDef = mapObjectTypes.types.find(t => t.type === type);
        if (!typeDef) return currentObject;

        const props: Record<string, any> = {};
        const types: Record<string, string> = {};

        Object.entries(typeDef.properties).forEach(([name, defaultValue]) => {
            if (currentObject.properties && currentObject.properties[name] !== undefined) {
                // Keep existing value if property name matches
                props[name] = currentObject.properties[name];
                types[name] = currentObject.propertytypes?.[name] || getPropertyType(currentObject.properties[name]);
            } else {
                // Use default value
                props[name] = defaultValue;
                types[name] = getPropertyType(defaultValue);
            }
        });

        return { ...currentObject, properties: props, propertytypes: types };
    };

    const [editedObject, setEditedObject] = useState<MapObject>(() => {
        let initialType = object.type;
        if (!initialType && availableTypes.length > 0) {
            initialType = availableTypes[0].type;
        }
        return prefillProperties(initialType, { ...object, type: initialType });
    });
    const [newPropName, setNewPropName] = useState('');

    const updateField = (field: keyof MapObject, value: any) => {
        let newObject = { ...editedObject, [field]: value };
        if (field === 'type') {
            newObject = prefillProperties(value, newObject);
        }
        setEditedObject(newObject);
    };

    const updateProperty = (name: string, value: any) => {
        const props = { ...(editedObject.properties || {}) };
        props[name] = value;
        setEditedObject(prev => ({ ...prev, properties: props }));
    };

    const removeProperty = (name: string) => {
        const props = { ...(editedObject.properties || {}) };
        delete props[name];
        
        const types = { ...(editedObject.propertytypes || {}) };
        delete types[name];

        setEditedObject(prev => ({ ...prev, properties: props, propertytypes: types }));
    };

    const addProperty = () => {
        if (!newPropName || editedObject.properties?.[newPropName]) return;
        updateProperty(newPropName, '');
        const types = { ...(editedObject.propertytypes || {}) };
        types[newPropName] = 'string';
        setEditedObject(prev => ({ ...prev, propertytypes: types }));
        setNewPropName('');
    };

    const getAppearanceGid = (appearanceId: string): number | null => {
        if (!projectData || !tilesets) return null;
        for (const app of projectData.data.appearances) {
            const itemApp = app.items?.find(i => i.id === appearanceId);
            if (itemApp) {
                const tileset = tilesets.find(ts => ts.name === app.tileset);
                if (tileset) return tileset.firstgid + itemApp.i;
            }
            const mobApp = app.mobs?.find(m => m.id === appearanceId);
            if (mobApp) {
                const tileset = tilesets.find(ts => ts.name === app.tileset);
                if (tileset) {
                    const frameIndex = (mobApp as any).i !== undefined ? (mobApp as any).i : (mobApp.d?.[0] || 0);
                    return tileset.firstgid + frameIndex;
                }
            }
        }
        return null;
    };

    const handleMobSelect = (mobId: string) => {
        const mobType = projectData?.data.mobTypes.find(m => m.id === mobId);
        if (mobType) {
            const gid = getAppearanceGid(mobType.appearance);
            setEditedObject(prev => ({
                ...prev,
                gid: gid !== null ? gid : prev.gid,
                properties: { ...(prev.properties || {}), mobId }
            }));
        }
        setIsMobPickerOpen(false);
    };

    const handleItemSelect = (itemId: string) => {
        if (activePropName) {
            let appearanceId = itemId;
            const item = projectData?.data.items.find(i => i.id === itemId);
            if (item) {
                appearanceId = item.appearance || itemId;
            } else {
                const objType = projectData?.data.objectTypes.find(o => o.id === itemId);
                if (objType) {
                    appearanceId = objType.appearance || objType.closedAppearance || itemId;
                }
            }

            const gid = getAppearanceGid(appearanceId);
            setEditedObject(prev => ({
                ...prev,
                gid: gid !== null ? gid : prev.gid,
                properties: { ...(prev.properties || {}), [activePropName]: itemId }
            }));
        }
        setIsItemPickerOpen(false);
        setActivePropName(null);
    };

    const handleNPCSelect = (npcId: string) => {
        const npc = projectData?.data.npcs.find(n => n.id === npcId);
        if (npc) {
            const mobType = projectData?.data.mobTypes.find(m => m.id === npc.type);
            if (mobType) {
                const gid = getAppearanceGid(mobType.appearance);
                setEditedObject(prev => ({
                    ...prev,
                    gid: gid !== null ? gid : prev.gid,
                    properties: { ...(prev.properties || {}), npcId }
                }));
            } else {
                setEditedObject(prev => ({
                    ...prev,
                    properties: { ...(prev.properties || {}), npcId }
                }));
            }
        }
        setIsNPCPickerOpen(false);
    };

    const handleAppearanceSelect = (appearanceId: string) => {
        if (activePropName) {
            const gid = getAppearanceGid(appearanceId);
            setEditedObject(prev => ({
                ...prev,
                gid: gid !== null ? gid : prev.gid,
                properties: { ...(prev.properties || {}), [activePropName]: appearanceId }
            }));
        }
        setIsAppearancePickerOpen(false);
        setActivePropName(null);
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content" style={{ width: '600px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <h3 style={{ margin: 0 }}>{isNew ? 'Add' : 'Edit'} Map Object</h3>
                    {!isNew && onDelete && (
                        <button
                            onClick={async () => {
                                if (await confirm('Are you sure you want to delete this object?')) {
                                    onDelete(editedObject.id);
                                }
                            }}
                            style={{ backgroundColor: '#ff4444', padding: '5px 10px', fontSize: '0.8rem' }}
                        >
                            Delete Object
                        </button>
                    )}
                </div>
                
                <div style={{ marginBottom: '20px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px' }}>
                        <tbody>
                            <tr style={{ borderBottom: '1px solid #333' }}>
                                <td style={{ padding: '8px', fontSize: '0.9rem', width: '30%' }}>Type</td>
                                <td style={{ padding: '8px' }}>
                                    <select 
                                        style={{ width: '100%', padding: '4px', backgroundColor: '#3c3c3c', border: '1px solid #454545', color: 'white', borderRadius: '4px' }}
                                        value={editedObject.type || (availableTypes.length > 0 ? availableTypes[0].type : '')} 
                                        onChange={(e) => updateField('type', e.target.value)}
                                    >
                                        {availableTypes.map(t => (
                                            <option key={t.type} value={t.type}>{t.type}</option>
                                        ))}
                                    </select>
                                </td>
                                <td style={{ padding: '8px', width: '40px' }}></td>
                            </tr>
                            {Object.entries(editedObject.properties || {}).map(([name, value]) => {
                                const propType = editedObject.propertytypes?.[name] || 'string';
                                const typeDef = mapObjectTypes.types.find(t => t.type === editedObject.type);
                                const isCoreProperty = typeDef && Object.keys(typeDef.properties).includes(name);
                                const isReadOnly = ['mobId', 'npcId', 'itemId', 'doorTypeId', 'defid', 'appearanceId'].includes(name);

                                return (
                                    <tr key={name} style={{ borderBottom: '1px solid #333' }}>
                                        <td style={{ padding: '8px', fontSize: '0.9rem' }}>{name}</td>
                                        <td style={{ padding: '8px' }}>
                                            <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                                                {propType === 'bool' ? (
                                                    <input 
                                                        type="checkbox"
                                                        checked={!!value}
                                                        onChange={(e) => updateProperty(name, e.target.checked)}
                                                    />
                                                ) : propType === 'int' ? (
                                                    <input 
                                                        type="number"
                                                        style={{ width: '100%', padding: '4px' }}
                                                        value={value} 
                                                        onChange={(e) => updateProperty(name, parseInt(e.target.value) || 0)} 
                                                    />
                                                ) : name === 'direction' ? (
                                                    <select 
                                                        style={{ width: '100%', padding: '4px', backgroundColor: '#3c3c3c', border: '1px solid #454545', color: 'white', borderRadius: '4px' }}
                                                        value={value || 'up'} 
                                                        onChange={(e) => updateProperty(name, e.target.value)}
                                                    >
                                                        <option value="up">up</option>
                                                        <option value="down">down</option>
                                                    </select>
                                                ) : (
                                                    <input 
                                                        style={{ width: '100%', padding: '4px', backgroundColor: isReadOnly ? '#2d2d2d' : undefined }}
                                                        value={value} 
                                                        onChange={(e) => updateProperty(name, e.target.value)}
                                                        readOnly={isReadOnly}
                                                    />
                                                )}

                                                {name === 'mobId' && (
                                                    <button onClick={() => setIsMobPickerOpen(true)} title="Browse Mobs">
                                                        <Search size={14} />
                                                    </button>
                                                )}
                                                {name === 'npcId' && (
                                                    <button onClick={() => setIsNPCPickerOpen(true)} title="Browse NPCs">
                                                        <Search size={14} />
                                                    </button>
                                                )}
                                                {(name === 'itemId' || name === 'doorTypeId' || name === 'defid') && (
                                                    <button onClick={() => { setActivePropName(name); setIsItemPickerOpen(true); }} title="Browse Items">
                                                        <Search size={14} />
                                                    </button>
                                                )}
                                                {name === 'appearanceId' && (
                                                    <button onClick={() => { setActivePropName(name); setIsAppearancePickerOpen(true); }} title="Browse Appearances">
                                                        <Search size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ padding: '8px' }}>
                                            {!isCoreProperty && (
                                                <button 
                                                    onClick={() => removeProperty(name)}
                                                    style={{ background: 'none', border: 'none', color: '#ff4444', cursor: 'pointer', padding: 0 }}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    
                    <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
                        <input 
                            placeholder="New property name..."
                            value={newPropName}
                            onChange={(e) => setNewPropName(e.target.value)}
                            style={{ flexGrow: 1 }}
                        />
                        <button onClick={addProperty} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            <Plus size={16} /> Add Property
                        </button>
                    </div>
                </div>

                <div className="modal-actions">
                    <button onClick={onCancel} style={{ backgroundColor: '#444' }}>Cancel</button>
                    <button onClick={() => onConfirm({ ...editedObject, name: '' })}>Confirm</button>
                </div>
            </div>

            {isMobPickerOpen && (
                <MobTypePickerModal
                    onSelect={handleMobSelect}
                    onCancel={() => setIsMobPickerOpen(false)}
                />
            )}

            {isItemPickerOpen && (
                <ItemPickerModal
                    onSelect={handleItemSelect}
                    onCancel={() => { setIsItemPickerOpen(false); setActivePropName(null); }}
                    filterType={
                        activePropName === 'doorTypeId' ? 'linkedDoor' :
                        (activePropName === 'defid' && (editedObject.type === 'Lever' || editedObject.type === 'Sign')) ? 'objectOnly' :
                        'itemOnly'
                    }
                />
            )}

            {isAppearancePickerOpen && (
                <AppearancePickerModal
                    onSelect={handleAppearanceSelect}
                    onCancel={() => { setIsAppearancePickerOpen(false); setActivePropName(null); }}
                />
            )}

            {isNPCPickerOpen && (
                <NPCPickerModal
                    onSelect={handleNPCSelect}
                    onCancel={() => setIsNPCPickerOpen(false)}
                />
            )}
        </div>
    );
};

export default EditMapObjectModal;
