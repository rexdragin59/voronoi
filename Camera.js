import {ctx} from './Canvas.js';
import {vec2} from './Geometry.js';

// constructor
function Camera()
{
	this.topLeft = new vec2(0, 0);	// vec2; world coords
	this.topLeftDst = new vec2(0, 0);	// vec2; world coords
	this.zoomExpon = 0.0;	// multiplicative zoom factor == 2^zoomExpon; camera width (in world coords) is CANVAS_WIDTH*2^-zoomExpon
	this.zoomExponDst = 0.0;
}

// internal zoom function
// adjust zoom exponent by arg while keeping one fixed point
// worldFixedPos is world coords of point that transforms to same screen coords before/after zoom
// using world-to-screen transform, (f-t)*2^z == (f-t')*2^z', where
//		f is fixed point's world coords
//		t is world coords of topLeft before zoom
//		t' is world coords of topLeft after zoom
// then we solve for t' = f - (f-t)*2^z/2^z
const CAMERA_ZOOM_RATE = 0.07;
Camera.prototype.zoom = function(plusZoomExpon, worldFixedPos)
{
	this.zoomExponDst += plusZoomExpon;
	this.topLeftDst = worldFixedPos.subtract( worldFixedPos.subtract(this.topLeftDst).mult(2**-plusZoomExpon) );
}

// external-facing zoom function
Camera.prototype.zoom_in = function(screenFixedPos)
{
	this.zoom(CAMERA_ZOOM_RATE, screenFixedPos);
}

// external-facing zoom function
Camera.prototype.zoom_out = function(screenFixedPos)
{
	this.zoom(-CAMERA_ZOOM_RATE, screenFixedPos);
}

Camera.prototype.reset_camera = function()
{
	this.zoomExponDst = 0.0;
	this.topLeftDst.x = 0.0;
	this.topLeftDst.y = 0.0;
}

// deltaScreenCoords is vec2
// moves camera in the direct of deltaScreenCoords
Camera.prototype.pan = function(deltaScreenCoords)
{
	this.topLeftDst = this.topLeftDst.add(deltaScreenCoords.mult(2**-this.zoomExpon));
}

Camera.prototype.set_transform_matrix = function()
{
	// matrix converts draw calls (world coords) to screen coords
	ctx.setTransform(2**this.zoomExpon, 0, 0, 2**this.zoomExpon, -this.topLeft.x*2**this.zoomExpon, -this.topLeft.y*2**this.zoomExpon);
}

// returns vec2 in world coords
Camera.prototype.screen_to_world_coords = function(screenPos)
{
	return screenPos.mult(2**-this.zoomExpon).add(this.topLeft);
}

// returns vec2 in screen coords
Camera.prototype.world_to_screen_coords = function(worldPos)
{
	return worldPos.subtract(this.topLeft).mult(2**this.zoomExpon);
}

Camera.prototype.update = function()
{
	// exponentially decay towards destination zoom & destination topLeft
	const PAN_DECAY_FACTOR = 0.87;
	this.topLeft = this.topLeftDst.add(this.topLeft.subtract(this.topLeftDst).mult(PAN_DECAY_FACTOR));
	
	const ZOOM_DECAY_FACTOR = 0.87;
	this.zoomExpon = this.zoomExponDst + (this.zoomExpon - this.zoomExponDst)*ZOOM_DECAY_FACTOR
}
let camera = new Camera();

export {camera};