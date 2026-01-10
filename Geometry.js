import {ctx} from './Canvas.js';
import {debugFrame} from './GameEngine.js';

// constructor
function vec2(x, y, debugId = undefined){
	this.x = x;
	this.y = y;
	this.debugId = debugId;
}

// returns new vec2
vec2.prototype.subtract = function(v)
{
	return new vec2(this.x - v.x, this.y - v.y);
}

// returns new vec2
vec2.prototype.normalize = function()
{
	let len = this.len();
	if (len == 0.0)
	{
		throw 'cannot normalize zero vector';
	}
	return this.mult(1/len);
}

// returns new vec2
vec2.prototype.add = function(v)
{
	return new vec2(this.x + v.x, this.y + v.y);
}

// returns new vec2
vec2.prototype.mult = function(c)
{
	return new vec2(this.x*c, this.y*c);
}

vec2.prototype.len = function()
{
	return Math.sqrt(this.len_sq());
}

vec2.prototype.len_sq = function()
{
	return vec2.dot(this, this);
}

// returns new vec2 in memory at same geometric location as *this* vec2
vec2.prototype.clone = function()
{
	return new vec2(this.x, this.y);
}

vec2.dot = function(v1, v2)
{
	return v1.x*v2.x + v1.y*v2.y;
}

// 2d scalar cross product
vec2.cross = function(v1, v2)
{
	return v1.x*v2.y - v2.x*v1.y;
}

// args are vec2 objects
// returns boolean
const MIN_SIN = 1e-9;
// will throw error in vec2.normalize if zero vector is one of the args
vec2.is_parallel = function(v1, v2){
	let v1n = v1.normalize();
	let v2n = v2.normalize();
	return Math.abs( v1n.x*v2n.y - v1n.y*v2n.x ) < MIN_SIN;	// normalize first to minimize influence of vector length on parallel result
//	return Math.abs(v1.x*v2.y - v2.x*v1.y) < MIN_VEC_LEN;
	// ERROR PREVIOUSLY HERE: crossProd(v1, v2) == zero if parallel vectors OR if one (or both) vectors have very small length
}

const MIN_VEC_LEN = 1e-9;
vec2.is_same_loc = function(v1, v2)
{
	// hopefully more robust against floating point error than [(v1-v2).len_sq() == 0]
	return v1.subtract(v2).len_sq() < MIN_VEC_LEN*MIN_VEC_LEN;
}

// returns new vec2 equal to *this* vec2 rotate theta radians about origin
vec2.prototype.rotate = function(theta)
{
	let COS = Math.cos(theta);
	let SIN = Math.sin(theta);
	return new vec2(this.x*COS - this.y*SIN, this.x*SIN + this.y*COS);
}

const VERTEX_RADIUS = 4;
vec2.prototype.render_solid = function(colorStr, radius = VERTEX_RADIUS)
{
	ctx.fillStyle = colorStr;
	ctx.beginPath();
	ctx.arc(this.x, this.y, radius, 0, 2*Math.PI);
	ctx.fill();
}

vec2.prototype.render_ring = function(colorStr, radius = VERTEX_RADIUS)
{
	ctx.strokeStyle = colorStr;
	ctx.beginPath();
	ctx.arc(this.x, this.y, radius, 0, 2*Math.PI);
	ctx.stroke();
}

// render text at arg world coords
vec2.prototype.render_text = function(textStr, colorStr)
{
	ctx.fillStyle = colorStr;
	ctx.fillText(textStr, this.x, this.y);
}

// since console.log(Vertex) doesn't always display correct values
vec2.prototype.toString = function()
{
	return '(('.concat(this.x, ', ', this.y, '); id=', (this.debugId != undefined ? this.debugId : ''), ')');
}

// only renders debugId text; does NOT render vertex itself
vec2.prototype.render_debug_id = function(colorStr)
{
	this.render_offset_legend_text(this.debugId, colorStr, vec2.get_legend_offset(this.debugId.toString()));
}

function* gen_id(startIndex = 0, prefix = undefined)
{
	for(let i = startIndex; true; ++i)
	{
		yield (prefix != undefined ? prefix : '').concat(i);
	}
}

// constructor
function LineSeg(r1, r2, debugId = undefined)
{
	this.r1 = r1;
	this.r2 = r2;
	this.debugId = debugId;
}
LineSeg.prototype.render = function(colorStr, radius = undefined)
{
	ctx.strokeStyle = colorStr;
	ctx.beginPath();
	ctx.moveTo(this.r1.x, this.r1.y);
	ctx.lineTo(this.r2.x, this.r2.y);
	ctx.stroke();
	if (radius != undefined)
	{
		this.r1.render_solid(colorStr, radius);
		this.r2.render_solid(colorStr, radius);
	}
}

// render positive&negative [sawtooth wave with arg num periods], similar to sin wave, along *this* LineSeg to distinguish from other collinear line segs
// nPeriods is positive integer or positive half-[odd integer]
// amplitude radio is amplitude/lineSegLength
LineSeg.prototype.render_saw = function(colorStr = '#000000FF', nPeriods = 10, amplitudeRatio = 1/35.4, vertexRadius1 = undefined, vertexRadius2 = undefined){
	const lineDirec = this.r2.subtract(this.r1);
	if (amplitudeRatio == undefined){
		amplitudeRatio = lineDirec.len()/35.4;
	}
	normal = lineDirec.mult(amplitudeRatio);	// euclidean length == amplitude
	normal = new vec2(normal.y, -normal.x);
	
	const SAW_START_PROGRESS = 0.1;	// begin sawtooth at a distance from vertex, to display correct lineseg angle near vertex
	let nHumps = Math.floor(2*nPeriods);
	let progressArr = new Array(nHumps).fill(0).map( (val, index) => (index+0.5)/nHumps*(1-2*SAW_START_PROGRESS)+SAW_START_PROGRESS );	// linearly interpolate [evenly-distributed progress] between (SAW_START_PROGRESS) and (1-SAW_START_PROGRESS)
	
	ctx.strokeStyle = colorStr;
	ctx.beginPath();
	ctx.moveTo(this.r1.x, this.r1.y);
	let vSawStart = lineDirec.mult(SAW_START_PROGRESS).add(this.r1);
	ctx.lineTo(vSawStart.x, vSawStart.y);
	for(let i = 0; i < progressArr.length; ++i)
	{
		let v = lineDirec.mult(progressArr[i]).add(this.r1).add(normal.mult(i % 2 == 0 ? 1 : -1));
		ctx.lineTo(v.x, v.y);
	}
	let vSawEnd = lineDirec.mult(1-SAW_START_PROGRESS).add(this.r1);
	ctx.lineTo(vSawEnd.x, vSawEnd.y);
	ctx.lineTo(this.r2.x, this.r2.y);
	ctx.stroke();
	
	if (vertexRadius1 != undefined)
	{
		this.r1.render_ring(colorStr, vertexRadius1);
		if (vertexRadius2 != undefined){
			this.r2.render_ring(colorStr, vertexRadius2);
		}else{
			this.r2.render_ring(colorStr, vertexRadius1);
		}
	}
}

LineSeg.prototype.toString = function()
{
	return '( '.concat(this.r1.toString(), ' to ', this.r2.toString(), '; id=', (this.debugId != undefined ? this.debugId : ''), ' )');
}

// lehmer linear congruential generator
// returns nArgs psuedorandom numbers uniformly distributed in [0, 1)
// m is prime, and multiplier is largest int (mod m) with largest multiplicative order mod m
// by design, seed is coprime to RNG_MOD
const RNG_MULTIPLIER = 134;
const RNG_MOD = 137;
const RNG_OFFSET = 8;	// 2^RNG_OFFSET > RNG_MOD
function rng(seedStr, nArgs = 1)
{
	if (nArgs <= 0){
		throw 'cannot generate non-positive quantity of random numbers';
	}
	
	// convert seedStr to hash mod RNG_MOD
	let powMod = 1;
	let hash = seedStr.charCodeAt(0);
	for(let i = 1; i < seedStr.length; ++i)
	{
		powMod = (128*powMod) % RNG_MOD;
		hash += seedStr.charCodeAt(i)*powMod;	// hash = s[0] + s[1]*128^1 + s[2]*128^2 + s[3]*128^3 + ... + s[n]*128^n (mod RNG_MOD)
		// 128 because alphabet ascii is in range [32, 126]
	}
	let x = hash % RNG_MOD;	// seed
	
	// offset a fixed number of terms in order to countert initial predictability
	for(let i = 0; i < RNG_OFFSET; ++i){
		x = x*RNG_MULTIPLIER % RNG_MOD;
	}
	
	let rNums = [];
	for(let i = 0; i < nArgs; ++i){
		x = x*RNG_MULTIPLIER % RNG_MOD;
		rNums.push(x);
	}
	
	return rNums.map(x => x/RNG_MOD);
}

function lerp(a, b, x)
{
	return a*(1-x) + b*x;
}

// compute pseudorandom random unit vector seeded by seedStr, oscillating in angle via two sinusoids, based on current frame
// returns vec2
vec2.get_legend_offset = function(seedStr)
{
	const LEGEND_OFFSET_DIST = 38;
	const MIN_OMEGA_1 = 0.006;
	const MAX_OMEGA_1 = 0.007;
	const MIN_OMEGA_2 = 0.011;
	const MAX_OMEGA_2 = 0.012;
	let [r1, r2, r3, r4] = rng(seedStr, 4);
	let [w1, w2, phi1, phi2] = [lerp(MIN_OMEGA_1, MAX_OMEGA_1, r1), lerp(MIN_OMEGA_2, MAX_OMEGA_2, r2), lerp(0, 2*Math.PI, r3), lerp(0, 2*Math.PI, r4)];
	let theta = lerp(0, 2*Math.PI, 0.5*(Math.sin(w1*debugFrame + phi1) + Math.sin(w2*debugFrame + phi2)) + 1);
	return new vec2(Math.cos(theta), Math.sin(theta)).mult(LEGEND_OFFSET_DIST);
}

const UNIVERSAL_LINE_WIDTH = 2.01;

// render text offset by offsetVec (in onscreen pixel coords)
// and render thin lineSeg connecting *this* vector and text location
vec2.prototype.render_offset_legend_text = function(textStr, colorStr = '#000000FF', offsetVec = undefined)
{
	let v2 = this.add(offsetVec != undefined ? offsetVec : new vec2(0, 0));
	v2.render_text(textStr, colorStr);

	const TEXT_LEGEND_LINE_WIDTH = 0.9;
	ctx.lineWidth = TEXT_LEGEND_LINE_WIDTH;
	new LineSeg(this, v2).render(colorStr);
	ctx.lineWidth = UNIVERSAL_LINE_WIDTH;
};

// render debugId and midpoint ONLY; do not render endpoints nor lineSeg
LineSeg.prototype.render_debug_id = function(colorStr = '#000000FF')
{
	let mid = this.r1.add(this.r2).mult(0.5);
	const lineDirec = this.r2.subtract(this.r1);
	if (vec2.is_same_loc(lineDirec, new vec2(0, 0)))	// if lineSeg is single point, then no normal line segment jutting out
	{
		mid.render_text(this.debugId, colorStr);
	}
	else
	{
		const MIDPOINT_RADIUS = 3.5;
		mid.render_solid(colorStr, MIDPOINT_RADIUS);
		mid.render_offset_legend_text(this.debugId, colorStr, vec2.get_legend_offset(this.debugId.toString()));
	}
}

// constructor
function Rect(x, y, w, h)
{
	this.x = x;
	this.y = y;
	this.w = w;
	this.h = h;
}

export {vec2, LineSeg, lerp, rng, Rect, gen_id};