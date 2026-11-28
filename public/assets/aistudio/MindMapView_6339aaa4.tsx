import React, { useEffect, useMemo, useState, useRef } from 'react';
import type { MindMapNode } from '../types';
import { ZoomInIcon, ZoomOutIcon, ArrowsExpandIcon } from './icons';

// Let TypeScript know that 'mermaid' is available on the window object
declare const mermaid: any;

/**
 * Converts the hierarchical MindMapNode data into a Mermaid flowchart string.
 */
const convertDataToMermaid = (data: MindMapNode): string => {
    let idCounter = 0;
    const links: string[] = [];
    const styles: string[] = [];
    
    const traverse = (node: MindMapNode, parentId: string | null, depth: number) => {
        const nodeId = `node${idCounter++}`;
        const nodeName = node.name.replace(/"/g, '#quot;').replace(/;/g, '#59;');
        
        if (parentId) {
            links.push(`${parentId} --> ${nodeId}("${nodeName}")`);
        } else {
            links.push(`${nodeId}("${nodeName}")`);
            styles.push(`style ${nodeId} fill:#5B21B6,stroke:#C4B5FD,stroke-width:4px,color:#fff,font-weight:bold,font-size:16px`);
        }
        
        if (depth > 0) {
            const colorGroup = (depth - 1) % 4;
            styles.push(`class ${nodeId} colorGroup${colorGroup}`);
        }

        if (node.children) {
            node.children.forEach(child => traverse(child, nodeId, depth + 1));
        }
    };
    
    traverse(data, null, 0);

    const styleDefs = `
        classDef colorGroup0 fill:#1F2937,stroke:#34D399,stroke-width:2px,color:#fff;
        classDef colorGroup1 fill:#1F2937,stroke:#FBBF24,stroke-width:2px,color:#fff;
        classDef colorGroup2 fill:#1F2937,stroke:#60A5FA,stroke-width:2px,color:#fff;
        classDef colorGroup3 fill:#1F2937,stroke:#F87171,stroke-width:2px,color:#fff;
    `;
    
    return `graph TD\n${links.join('\n')}\n${styleDefs}\n${styles.join('\n')}`;
};

const MIN_SCALE = 0.2;
const MAX_SCALE = 3;

export const MindMapView: React.FC<{ data: MindMapNode }> = ({ data }) => {
    const [svg, setSvg] = useState('<div class="flex items-center justify-center h-full text-gray-400"><div class="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500 mr-3"></div>Generating visualization...</div>');
    const mermaidChartDefinition = useMemo(() => convertDataToMermaid(data), [data]);

    const [transform, setTransform] = useState({ scale: 1, translateX: 0, translateY: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const panStartRef = useRef({ x: 0, y: 0 });

    useEffect(() => {
        mermaid.initialize({
            startOnLoad: false,
            theme: 'base',
            themeVariables: {
                background: 'transparent',
                primaryColor: '#111827',
                primaryTextColor: '#FFFFFF',
                primaryBorderColor: '#4B5563',
                lineColor: '#6B7280',
                textColor: '#D1D5DB',
                fontSize: '14px',
            },
            flowchart: {
                curve: 'basis',
                nodeSpacing: 70,
                rankSpacing: 60,
            }
        });

        const renderMermaid = async () => {
            try {
                const { svg: renderedSvg } = await mermaid.render('mermaid-graph-container', mermaidChartDefinition);
                setSvg(renderedSvg);
            } catch (e) {
                console.error("Mermaid rendering error:", e);
                setSvg('<p class="text-red-400">Error: Could not render the mind map.</p>');
            }
        };
        
        renderMermaid();

    }, [mermaidChartDefinition]);

    const handleWheel = (e: React.WheelEvent) => {
        e.preventDefault();
        const scaleAmount = -e.deltaY * 0.001;
        const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, transform.scale + scaleAmount));
        
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const newTranslateX = mouseX - (mouseX - transform.translateX) * (newScale / transform.scale);
        const newTranslateY = mouseY - (mouseY - transform.translateY) * (newScale / transform.scale);
        
        setTransform({ scale: newScale, translateX: newTranslateX, translateY: newTranslateY });
    };

    const handleMouseDown = (e: React.MouseEvent) => {
        e.preventDefault();
        setIsPanning(true);
        panStartRef.current = {
            x: e.clientX - transform.translateX,
            y: e.clientY - transform.translateY,
        };
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (!isPanning) return;
        e.preventDefault();
        const newTranslateX = e.clientX - panStartRef.current.x;
        const newTranslateY = e.clientY - panStartRef.current.y;
        setTransform(prev => ({ ...prev, translateX: newTranslateX, translateY: newTranslateY }));
    };

    const handleMouseUp = () => {
        setIsPanning(false);
    };

    const handleZoom = (direction: 'in' | 'out') => {
        const scaleAmount = direction === 'in' ? 0.2 : -0.2;
        setTransform(prev => ({
            ...prev,
            scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale + scaleAmount))
        }));
    };

    const handleResetView = () => {
        setTransform({ scale: 1, translateX: 0, translateY: 0 });
    };

    return (
        <div className="relative w-full h-full">
            <div
                ref={containerRef}
                className="w-full h-full overflow-hidden bg-transparent"
                style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onWheel={handleWheel}
            >
                <div
                    className="w-full h-full transition-transform duration-100 ease-out"
                    style={{
                        transform: `translate(${transform.translateX}px, ${transform.translateY}px) scale(${transform.scale})`,
                        transformOrigin: '0 0',
                    }}
                >
                    <div
                        className="w-full h-full flex items-center justify-center"
                        dangerouslySetInnerHTML={{ __html: svg }}
                    />
                </div>
            </div>

            <div className="absolute bottom-4 right-4 bg-gray-800/50 backdrop-blur-sm p-1.5 rounded-lg flex flex-col gap-1.5 border border-gray-700 shadow-lg">
                <button onClick={() => handleZoom('in')} className="p-2 text-gray-300 hover:text-white hover:bg-gray-700/50 rounded-md transition-colors" aria-label="Zoom In">
                    <ZoomInIcon className="w-6 h-6" />
                </button>
                <button onClick={() => handleZoom('out')} className="p-2 text-gray-300 hover:text-white hover:bg-gray-700/50 rounded-md transition-colors" aria-label="Zoom Out">
                    <ZoomOutIcon className="w-6 h-6" />
                </button>
                <button onClick={handleResetView} className="p-2 text-gray-300 hover:text-white hover:bg-gray-700/50 rounded-md transition-colors" aria-label="Reset View">
                    <ArrowsExpandIcon className="w-6 h-6" />
                </button>
            </div>
        </div>
    );
};