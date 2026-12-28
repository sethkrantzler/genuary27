import React, { useEffect } from 'react';
import GUI from 'lil-gui';
import { PromptHint } from '../../components/PromptHint';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';


const Day29Project = () => {
    
    const { camera, scene, viewport } = useThree();

    useEffect(() => {
        camera.position.set(0, 0, 1.5);
        camera.lookAt(0, 0, 0);
    }, [camera]);

    useEffect(() => {
        scene.background = new THREE.Color(0, 0, 0);
    }, [scene]);
    
    useEffect(() => {
        const gui = new GUI();
        gui.hide();
        const toggleGUIVisibility = (event: KeyboardEvent) => {
            if (event.key === 'h') {
                gui.domElement.style.display = gui.domElement.style.display === 'none' ? '' : 'none';
            }
        };
    
        window.addEventListener('keydown', toggleGUIVisibility);

    
        return () => {
          
            window.removeEventListener('keydown', toggleGUIVisibility);
            gui.destroy();
        };
    }, []); 

    return (
        <>
        <PromptHint prompt={'Sculpting code. Create a work where the source code is the artwork itself.'} hint={''}/>
        </>
    );
};

export default Day29Project;
