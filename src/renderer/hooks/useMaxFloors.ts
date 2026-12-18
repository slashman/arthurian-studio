import { useEffect, useState } from 'react'
import { useProject } from '../ProjectContext'

/** Used for runtimes that don't declare `maxFloors` in runtimes.json. */
const DEFAULT_MAX_FLOORS = 3;

/** How many floors of a map the project's runtime loads; it ignores any above. */
export const useMaxFloors = (): number => {
    const { projectData } = useProject();
    const runtimeCode = projectData?.project.runtimeCode;
    const [maxFloors, setMaxFloors] = useState(DEFAULT_MAX_FLOORS);

    useEffect(() => {
        let isCurrent = true;
        window.electron.getRuntimes()
            .then(({ runtimes }) => {
                const runtime = runtimes.find(r => r.code === runtimeCode);
                if (isCurrent) setMaxFloors(runtime?.maxFloors ?? DEFAULT_MAX_FLOORS);
            })
            .catch(e => console.error('Error loading runtime metadata:', e));
        return () => { isCurrent = false; };
    }, [runtimeCode]);

    return maxFloors;
};
