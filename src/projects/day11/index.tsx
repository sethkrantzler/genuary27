import React, { useEffect } from 'react';
import GUI from 'lil-gui';
import { PromptHint } from '../../components/PromptHint';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CompletedSketch } from '../../utils/utils';


const Day11Project = () => {
    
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
        <CompletedSketch day={11} />
        <PromptHint prompt={'A pattern with a secret.'} hint={''}/>
        </>
    );
};

export default Day11Project;
