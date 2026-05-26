import React, { useEffect, useRef, useState } from 'react';
import Matter from 'matter-js';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Play, CheckCircle, Trash2, Tag, Layers } from 'lucide-react';

export const AntiGravityCanvas: React.FC = () => {
  const { tasks, updateTaskStatus, deleteTask } = useWorkspace();
  const sceneRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  
  const [gravityEnabled, setGravityEnabled] = useState(false);
  const [magneticEnabled, setMagneticEnabled] = useState(true);

  // Keep references to Matter.js entities
  const engineRef = useRef<Matter.Engine | null>(null);
  const runnerRef = useRef<Matter.Runner | null>(null);
  const bodiesMapRef = useRef<Record<string, Matter.Body>>({});
  const boundariesRef = useRef<Matter.Body[]>([]);

  // Filter tasks to show active ones in the gravity sandbox
  const activeTasks = tasks.filter(t => t.status !== 'completed');

  useEffect(() => {
    if (!sceneRef.current) return;

    const width = sceneRef.current.clientWidth || 800;
    const height = sceneRef.current.clientHeight || 500;

    // 1. Initialize Matter.js Engine
    const engine = Matter.Engine.create({
      gravity: { x: 0, y: gravityEnabled ? 0.2 : 0, scale: 0.001 }
    });
    engineRef.current = engine;
    const world = engine.world;

    // 2. Create Boundaries (walls & floor & ceiling)
    const wallThickness = 100;
    const ground = Matter.Bodies.rectangle(
      width / 2,
      height + wallThickness / 2,
      width * 2,
      wallThickness,
      { isStatic: true, label: 'ground' }
    );
    const ceiling = Matter.Bodies.rectangle(
      width / 2,
      -wallThickness / 2,
      width * 2,
      wallThickness,
      { isStatic: true, label: 'ceiling' }
    );
    const leftWall = Matter.Bodies.rectangle(
      -wallThickness / 2,
      height / 2,
      wallThickness,
      height * 2,
      { isStatic: true, label: 'leftWall' }
    );
    const rightWall = Matter.Bodies.rectangle(
      width + wallThickness / 2,
      height / 2,
      wallThickness,
      height * 2,
      { isStatic: true, label: 'rightWall' }
    );

    boundariesRef.current = [ground, ceiling, leftWall, rightWall];
    Matter.Composite.add(world, boundariesRef.current);

    // 3. Add Mouse Constraint for dragging
    const mouse = Matter.Mouse.create(sceneRef.current);
    const mouseConstraint = Matter.MouseConstraint.create(engine, {
      mouse: mouse,
      constraint: {
        stiffness: 0.2,
        render: { visible: false }
      }
    });
    Matter.Composite.add(world, mouseConstraint);

    // Make sure scroll is not hijacked
    mouseConstraint.mouse.element.removeEventListener('mousewheel', (mouseConstraint.mouse as any).mousewheel);
    mouseConstraint.mouse.element.removeEventListener('DOMMouseScroll', (mouseConstraint.mouse as any).mousewheel);

    // 4. Magnetic Grouping and Floating effect hook
    Matter.Events.on(engine, 'beforeUpdate', () => {
      const bodies = bodiesMapRef.current;
      
      // Floating air resistance drift (when gravity is off)
      if (!gravityEnabled) {
        Object.values(bodies).forEach((body) => {
          // Slow floating speed to feel like Zero-G drift
          const speed = Matter.Vector.magnitude(body.velocity);
          if (speed < 0.1) {
            Matter.Body.applyForce(body, body.position, {
              x: (Math.random() - 0.5) * 0.0001,
              y: (Math.random() - 0.5) * 0.0001,
            });
          }
        });
      }

      // Magnetic grouping logic
      if (magneticEnabled) {
        // Group bodies by task tag
        const groups: Record<string, Matter.Body[]> = {};
        
        Object.entries(bodies).forEach(([taskId, body]) => {
          const task = activeTasks.find(t => t.id.toString() === taskId);
          if (task) {
            const tag = task.group_tag || 'general';
            if (!groups[tag]) groups[tag] = [];
            groups[tag].push(body);
          }
        });

        // Apply a gentle force to draw items of the same group to their average centroid
        Object.values(groups).forEach((groupBodies) => {
          if (groupBodies.length <= 1) return;

          // Compute average X and Y (centroid)
          let sumX = 0;
          let sumY = 0;
          groupBodies.forEach((b) => {
            sumX += b.position.x;
            sumY += b.position.y;
          });
          const centerX = sumX / groupBodies.length;
          const centerY = sumY / groupBodies.length;

          // Apply soft force towards centroid
          groupBodies.forEach((b) => {
            const dx = centerX - b.position.x;
            const dy = centerY - b.position.y;
            // Limit distance impact to avoid snapping
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 50) {
              const forceScale = 0.000008; // Very soft magnetic pull
              Matter.Body.applyForce(b, b.position, {
                x: dx * forceScale,
                y: dy * forceScale,
              });
            }
          });
        });
      }
    });

    // 5. Start Runner
    const runner = Matter.Runner.create();
    runnerRef.current = runner;
    Matter.Runner.run(runner, engine);

    // 6. DOM Synchronization Loop
    let animFrameId: number;
    const updatePositions = () => {
      Object.entries(bodiesMapRef.current).forEach(([id, body]) => {
        const el = cardRefs.current[id];
        if (el) {
          // Adjust coordinates to align card center with body center
          // Body position is at center of rectangle: width = 230, height = 130
          const x = body.position.x - 115;
          const y = body.position.y - 65;
          el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${body.angle}rad)`;
        }
      });
      animFrameId = requestAnimationFrame(updatePositions);
    };
    animFrameId = requestAnimationFrame(updatePositions);

    // Handle container resize
    const handleResize = () => {
      if (!sceneRef.current) return;
      const newWidth = sceneRef.current.clientWidth;
      const newHeight = sceneRef.current.clientHeight;

      // Reposition boundaries
      Matter.Body.setPosition(ground, { x: newWidth / 2, y: newHeight + wallThickness / 2 });
      Matter.Body.setPosition(ceiling, { x: newWidth / 2, y: -wallThickness / 2 });
      Matter.Body.setPosition(leftWall, { x: -wallThickness / 2, y: newHeight / 2 });
      Matter.Body.setPosition(rightWall, { x: newWidth + wallThickness / 2, y: newHeight / 2 });
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animFrameId);
      
      if (runnerRef.current) Matter.Runner.stop(runnerRef.current);
      Matter.World.clear(world, false);
      Matter.Engine.clear(engine);
      bodiesMapRef.current = {};
    };
  }, [gravityEnabled, magneticEnabled]);

  // 7. Watch for task changes to add/remove physics bodies
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const world = engine.world;
    const currentBodiesMap = { ...bodiesMapRef.current };
    const nextBodiesMap: Record<string, Matter.Body> = {};

    activeTasks.forEach((task) => {
      const idStr = task.id.toString();
      if (currentBodiesMap[idStr]) {
        // Keep existing body
        nextBodiesMap[idStr] = currentBodiesMap[idStr];
        delete currentBodiesMap[idStr];
      } else {
        // Create new body for the task card (card size is 230x130)
        // Spawn cards randomly near the top half of the screen
        if (sceneRef.current) {
          const width = sceneRef.current.clientWidth || 800;
          const spawnX = 150 + Math.random() * (width - 300);
          const spawnY = 80 + Math.random() * 150;
          
          const body = Matter.Bodies.rectangle(spawnX, spawnY, 230, 130, {
            frictionAir: 0.05,
            restitution: 0.6,
            density: 0.001,
            label: `task-${idStr}`
          });
          
          Matter.Composite.add(world, body);
          nextBodiesMap[idStr] = body;
        }
      }
    });

    // Remove bodies for deleted tasks
    Object.entries(currentBodiesMap).forEach(([id, body]) => {
      Matter.Composite.remove(world, body);
      if (cardRefs.current[id]) {
        delete cardRefs.current[id];
      }
    });

    bodiesMapRef.current = nextBodiesMap;
  }, [tasks]);

  return (
    <div className="flex flex-col h-full w-full">
      {/* Simulation Dashboard Controls */}
      <div className="flex items-center justify-between p-3 border-b border-white/5 bg-white/2 z-10">
        <div className="flex items-center space-x-2">
          <Layers className="w-4 h-4 text-accent-neon" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">AntiGravity Workspace Sandbox</span>
        </div>
        <div className="flex items-center space-x-3">
          <button 
            onClick={() => setGravityEnabled(!gravityEnabled)}
            className={`px-3 py-1 text-xs rounded-full border transition-all duration-200 ${
              gravityEnabled 
                ? 'bg-accent-pink/15 border-accent-pink/30 text-accent-pink shadow-[0_0_10px_rgba(255,0,127,0.15)]' 
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/8'
            }`}
          >
            {gravityEnabled ? 'Gravity Enabled (0.2G)' : 'Zero-G Float Mode'}
          </button>
          <button 
            onClick={() => setMagneticEnabled(!magneticEnabled)}
            className={`px-3 py-1 text-xs rounded-full border transition-all duration-200 ${
              magneticEnabled 
                ? 'bg-accent-neon/15 border-accent-neon/30 text-accent-neon shadow-[0_0_10px_rgba(0,242,254,0.15)]' 
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {magneticEnabled ? 'Magnetic Grouping' : 'No Magnetic Force'}
          </button>
        </div>
      </div>

      {/* Physics Sandbox viewport */}
      <div 
        ref={sceneRef} 
        className="relative flex-1 w-full bg-black/10 overflow-hidden no-scrollbar select-none"
        style={{ height: 'calc(100% - 45px)' }}
      >
        {activeTasks.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-slate-500">
            <span className="text-sm font-medium">All tasks cleared. Add a task below to see it float.</span>
          </div>
        ) : (
          activeTasks.map((task) => (
            <div
              key={task.id}
              ref={(el) => {
                cardRefs.current[task.id.toString()] = el;
              }}
              className="absolute w-[230px] h-[130px] rounded-xl glass-card border border-white/5 p-4 flex flex-col justify-between cursor-grab active:cursor-grabbing hover:border-accent-neon/20 z-10"
              style={{
                // Prevent standard layout positioning; position is set strictly by Matter.js coordinates
                left: 0,
                top: 0,
                willChange: 'transform',
              }}
            >
              {/* Card Content */}
              <div>
                <div className="flex items-start justify-between">
                  <span className={`text-[9px] px-2 py-0.5 rounded-full border font-medium uppercase tracking-wider ${
                    task.category === 'architecture' ? 'bg-amber-500/10 border-amber-500/35 text-amber-400' :
                    task.category === 'ui' ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-400' :
                    task.category === 'ai' ? 'bg-purple-500/10 border-purple-500/35 text-purple-400' :
                    'bg-slate-500/10 border-slate-500/35 text-slate-400'
                  }`}>
                    {task.category}
                  </span>
                  
                  {/* Tag Indicator */}
                  {task.group_tag && (
                    <div className="flex items-center space-x-1 text-slate-500 text-[10px]">
                      <Tag className="w-2.5 h-2.5" />
                      <span className="truncate max-w-[80px]">{task.group_tag}</span>
                    </div>
                  )}
                </div>

                <h4 className="text-xs font-semibold text-white mt-2 line-clamp-2 select-none leading-relaxed">
                  {task.title}
                </h4>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 select-none">
                  {task.description}
                </p>
              </div>

              {/* Card Actions */}
              <div className="flex items-center justify-between border-t border-white/5 pt-2 mt-auto">
                <button
                  onClick={(e) => {
                    e.stopPropagation(); // Avoid triggering grab
                    updateTaskStatus(task.id, task.status === 'pending' ? 'in_progress' : 'completed');
                  }}
                  className={`flex items-center space-x-1 text-[10px] transition-colors ${
                    task.status === 'in_progress' 
                      ? 'text-emerald-400 hover:text-emerald-300' 
                      : 'text-accent-neon hover:text-cyan-300'
                  }`}
                >
                  {task.status === 'in_progress' ? (
                    <>
                      <CheckCircle className="w-3 h-3" />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      <span>Start</span>
                    </>
                  )}
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteTask(task.id);
                  }}
                  className="text-slate-500 hover:text-accent-pink transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
