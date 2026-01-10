import {vec2, gen_id} from './Geometry.js';

// base class constructor
function Particle()
{
	this.debugId = Particle.particleIdGen.next().value;
}
Particle.particleIdGen = gen_id(0);	// static member

Particle.prototype.is_dead = function()
{
	throw "un-overridden abstract base class method is_dead()";
}

Particle.prototype.update = function()
{
	throw "un-overridden abstract base class method update()";
}

Particle.prototype.render = function()
{
	throw "un-overridden abstract base class method render()";
}

let MIN_SPEED = 0.5;
let MAX_SPEED = 2.5;
function BallParticle(startPos)
{
	Particle.call(this);
	this.pos = startPos.clone();
	let theta = Math.random()*2*Math.PI;
	let speed = Math.random()*(MAX_SPEED - MIN_SPEED) + MIN_SPEED;
	this.vel = new vec2(speed, 0).rotate(theta);
}
BallParticle.prototype = Object.create(Particle.prototype);

import {CANVAS_WIDTH, CANVAS_HEIGHT} from './Canvas.js';
const BALL_RADIUS = 20.0;
BallParticle.prototype.is_dead = function()
{
	return this.pos.y - BALL_RADIUS > CANVAS_HEIGHT ||
		   this.pos.y + BALL_RADIUS < 0 ||
		   this.pos.x - BALL_RADIUS < 0 ||
		   this.pos.x + BALL_RADIUS > CANVAS_WIDTH;
}

BallParticle.prototype.update = function()
{
	this.pos = this.pos.add(this.vel);
}

import {ctx} from './Canvas.js';
const BALL_FILL_COLOR = '#203090FF';
const BALL_STROKE_COLOR = 'black';
BallParticle.prototype.render = function()
{
	this.pos.render_solid(BALL_FILL_COLOR, BALL_RADIUS);
	this.pos.render_ring(BALL_STROKE_COLOR, BALL_RADIUS);
}


const MAX_NUM_PARTICLES = 1000;

// constructor
function ParticleEngine()
{
	this.particles = [];
}
let particleEngine = new ParticleEngine();

ParticleEngine.prototype.reset_engine = function()
{
	this.particles.splice(0);
}

ParticleEngine.prototype.add_particle = function(particle)
{
	if (this.particles.length >= MAX_NUM_PARTICLES){
		console.log("too many particles; ignored adding another");
	}
	this.particles.push(particle);
}

ParticleEngine.prototype.update = function()
{
	this.particles.forEach(p => p.update());
	this.particles = this.particles.filter(p => !p.is_dead());
}

ParticleEngine.prototype.render = function()
{
	// lower y-position priority gets rendered first, and higher y-position priority gets rendered on top of lower priority Particles
	this.particles.forEach( p => p.render() );
}

export {particleEngine, BallParticle};