import {canvas, ctx, setup_canvas, load_image, apply_image, CANVAS_WIDTH, CANVAS_HEIGHT} from './Canvas.js';
import {camera} from './Camera.js';
import {vec2, LineSeg, gen_id} from './Geometry.js';
import {Voronoi} from './Voronoi.js';
import {particleEngine, BallParticle} from './ParticleEngine.js';

let xCanvas = undefined;
let yCanvas = undefined;
let debugFrame = 0;
const FPS_QTY_FRAMES_TO_RECORD = 60;
let fpsRecord = new Array(FPS_QTY_FRAMES_TO_RECORD).fill(0);
const NUM_FRAMES_PER_FPS_UPDATE = 20;
let prevFrameTime = 0;
let mustImmediatePause = false;	// for advancing 1 frame
let debugFlailPaused = false;

const MARQUEE_STRS_MAX_QTY = 10;
let marqueeStrs = [];	// Array of String of length at most MARQUEE_STRS_MAX_QTY
let marqueeFirstIndex = 0;


const FPS = 60;
let frame = 0;
let banner;
let gamePaused = false;
let mouseLoc = new vec2(0, 0);	// world coords
let mouseDownLoc = undefined;	// world coords vec2

let v1 = new vec2(350, 120, 'v1');
let v2 = new vec2(450, 140, 'v2');
let Ls = new LineSeg(v1, v2, 'L1');
let voronoi;

function write_marquee(str)
{
	marqueeStrs.push(str);
	if (marqueeStrs.length > MARQUEE_STRS_MAX_QTY)
	{
		marqueeStrs.splice(0, 1);
		++marqueeFirstIndex;
	}
	document.getElementById('errorMarquee').innerText = marqueeStrs.map((str, i) => (i+marqueeFirstIndex).toString().concat('>', str)).join('\n');

}

class GameEngine
{
	constructor()
	{
		// do nothing
	}
	
	calculate_canvas_corner()
	{
		let rect = canvas.getBoundingClientRect();
		xCanvas = rect.x;
		yCanvas = rect.y;
	}
	
	// set canvas and create Context
	setup(){
		setup_canvas();
		this.calculate_canvas_corner();
		
		// handle mouse down
		window.addEventListener('mousedown', function(e){
			let xMouse = e.clientX - xCanvas;
			let yMouse = e.clientY - yCanvas;
			// handle down here
			mouseDownLoc = new vec2(xMouse, yMouse);
			mouseDownLoc = camera.screen_to_world_coords(mouseDownLoc);
			particleEngine.add_particle(new BallParticle(mouseDownLoc));
		}.bind(this));
		
		// handle mouse motion
		window.addEventListener('mousemove', function(e){
			let xMouse = e.clientX - xCanvas;	// no need to add/subtract window.pageXOffset, because xCanvas already accounts for page offset
			let yMouse = e.clientY - yCanvas;
			
			// handle mouse motion here
			mouseLoc.x = xMouse;
			mouseLoc.y = yMouse;
			mouseLoc = camera.screen_to_world_coords(mouseLoc);
		}.bind(this));
		
		// handle mouse up
		window.addEventListener('mouseup', function(e){
			let xMouse = e.clientX - xCanvas;
			let yMouse = e.clientY - yCanvas;
			// handle mouse up here
			mouseLoc.x = xMouse;
			mouseLoc.y = yMouse;
			mouseLoc = camera.screen_to_world_coords(mouseLoc);
			mouseDownLoc = undefined;
		}.bind(this));
		
		// handle touch start
		window.addEventListener('touchstart', function(e){
			e.preventDefault();	// don't pan/zoom screen
			let xMouse = e.touches[0].clientX - xCanvas;
			let yMouse = e.touches[0].clientY - yCanvas;
			// handle touchStart here
			mouseLoc.x = xMouse;
			mouseLoc.y = yMouse;
			mouseLoc = camera.screen_to_world_coords(mouseLoc);
			mouseDownLoc = new vec2(xMouse, yMouse);
			mouseDownLoc = camera.screen_to_world_coords(mouseDownLoc);
			particleEngine.add_particle(new BallParticle(mouseDownLoc));
		}.bind(this), {passive: false});
		
		// handle touch move
		window.addEventListener('touchmove', function(e){
			e.preventDefault();	// don't pan/zoom screen
			let xMouse = e.touches[0].clientX - xCanvas;
			let yMouse = e.touches[0].clientY - yCanvas;
			// handle touchMove here
			mouseLoc.x = xMouse;
			mouseLoc.y = yMouse;
			mouseLoc = camera.screen_to_world_coords(mouseLoc);
		}.bind(this), {passive: false});
		
		// handle touch end
		window.addEventListener('touchend', function(e){
			e.preventDefault();	// don't pan/zoom screen
			// touchend must call e.preventDefault(), otherwise touchend will automatically generate phantom mousedown and mouseup immediately after touchend
			
			// handle touchEnd here
			mouseDownLoc = undefined;
		}.bind(this), {passive: false});
		
		// recalculate origin when zooming/scrolling
		window.addEventListener('scroll', function(e){
			this.calculate_canvas_corner();
		}.bind(this));
		window.addEventListener('zoom', function(e){
			this.calculate_canvas_corner();
		}.bind(this));
		
		const PAN_SPEED = 31.9;
		window.addEventListener('keydown', function(e){
			if (e.key == 'p')
			{
				gamePaused = !gamePaused;
				mustImmediatePause = false;
				console.log('game pause toggle; paused? ', gamePaused ? 'yes' : 'no');
			}
			else if(e.key == 'o')
			{
				debugFlailPaused = !debugFlailPaused;
				console.log('debug flail pause toggle; paused? ', debugFlailPaused ? 'yes' : 'no');
			}
			else if(e.key == '.')
			{
				// advance 1 frame, then pause
				//dstCameraRect = {x: 0, y: 0, w: CANVAS_WIDTH, h: CANVAS_HEIGHT};
				gamePaused = false;
				mustImmediatePause = true;
				console.log('advance 1 frame');
			}
			else if(e.key == '8')
			{
				camera.zoom_in(mouseLoc);
			}
			else if(e.key == '9')
			{
				camera.zoom_out(mouseLoc);
			}
			else if(e.key == '0')
			{
				camera.reset_camera();
			}
			else if(e.key == 'w')
			{
				camera.pan(new vec2(0, -PAN_SPEED));
			}
			else if(e.key == 's')
			{
				camera.pan(new vec2(0, +PAN_SPEED));
			}
			else if(e.key == 'a')
			{
				camera.pan(new vec2(-PAN_SPEED, 0));
			}
			else if(e.key == 'd')
			{
				camera.pan(new vec2(+PAN_SPEED, 0));
			}
		}.bind(this));

		// load resources
		banner = load_image('data:image/png;base64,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');
		
		/*
		// setup voronoi
		let idGen = gen_id(0, 't_');
		voronoi = new Voronoi([
			new vec2(CANVAS_WIDTH/2, CANVAS_HEIGHT/3, idGen.next().value),
			new vec2(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, idGen.next().value),
			new vec2(CANVAS_WIDTH/3, CANVAS_HEIGHT*2/3, idGen.next().value),
			new vec2(CANVAS_WIDTH*2/3, CANVAS_HEIGHT*2/3+10.1, idGen.next().value),
		]);
		*/
	}
	
	update(){
		if (!gamePaused)
		{
			if (mustImmediatePause)
			{
				gamePaused = true;
			}
			
			// game logic here
			particleEngine.update();
			voronoi = new Voronoi(particleEngine.particles.map(bp => {
				let pos = bp.pos.clone();
				pos.debugId = bp.debugId;
				return pos;
			}));
			++frame;
		}
		
		if (!debugFlailPaused)
		{
			++debugFrame;
		}
		
		camera.update();
		
		// fps
		let currTime = new Date().getTime();
		fpsRecord.splice(0, 1);
		fpsRecord.push(1000/(currTime-prevFrameTime));
		let mean = fpsRecord.reduce((accum, fps) => accum + fps)/FPS_QTY_FRAMES_TO_RECORD;
		let sumFpsSq = fpsRecord.map(fps => fps*fps).reduce((accum, fpsSq) => accum + fpsSq);
		let sampSd = Math.sqrt( (sumFpsSq-FPS_QTY_FRAMES_TO_RECORD*mean**2)/(FPS_QTY_FRAMES_TO_RECORD-1) );
		if (frame % NUM_FRAMES_PER_FPS_UPDATE == 0)
		{
			document.getElementById("fpsDisplay").innerText = `FPS mean: ${mean.toFixed(1)},    FPS sampSd: ${sampSd.toFixed(1)}`;
		}
		prevFrameTime = currTime;
	}

	render(){
		// clear screen
		ctx.setTransform(1, 0, 0, 1, 0, 0);	// load identity matrix
		ctx.fillStyle = "#401010FF";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		
		// set camera transformation
		camera.set_transform_matrix();
		
		// blit images to screen
		//apply_image(banner, Math.abs(((frame+150) % 300) - 150), 10);
		//apply_image(banner, 30, 130, 0.5);
		
		// render other things
		//ctx.font = "50px Arial";
		//ctx.fillStyle = '#FFFFFFFF';
		//ctx.strokeStyle = '#FFFF00FF';
		//ctx.fillText('Hello World', 100, 300);
		//ctx.strokeText('Hello World', 100, 300);
		
		particleEngine.render();
		voronoi.render();
		
		// render cursor
		const CURSOR_RADIUS = 5;
		ctx.fillStyle = '#FFFF00FF';
		ctx.beginPath();
		ctx.arc(mouseLoc.x, mouseLoc.y, CURSOR_RADIUS, 0, 2*Math.PI);
		ctx.fill();
		
		// render test line segment and debugIds
		// ctx.font = "20px Arial, sans serif";
		// Ls.render('olive', 6);
		// Ls.render_debug_id('olive');
		// v1.render_ring('cyan', 9);
		// v2.render_ring('cyan', 9);
		// v1.render_debug_id('cyan');
		// v2.render_debug_id('cyan');
	}
	
	gameLoop(){
		this.update();
		this.render();
	}
		
	run(){
		// execute frame logic and render at a rate of 60 FPS
		window.setInterval(this.gameLoop.bind(this), 1000/FPS);
		write_marquee('Finished setup; running...');
	}
	
	start_game(){
		console.log("game started");
		this.setup();
		this.run();
	}
}
let gameEngine = new GameEngine();


document.addEventListener("DOMContentLoaded", gameEngine.start_game.bind(gameEngine));
document.getElementById('errorMarquee').innerText = 'compile success';

export {gameEngine, frame, debugFrame, mouseLoc};