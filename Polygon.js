import {vec2, Rect} from './Geometry.js';
import {ctx} from './Canvas.js';

// constructor
// simple polygon of either counterclockwise or clockwise winding
// arg vertices is array of vec2 objects
function Polygon(vertices)
{
	if (vertices.length < 3){
		throw 'cannot have polygon with only '.concat(vertices.length, ' vertices; need at least 3');
	}
	this.vertices = vertices.slice();	// clone
}


// render line segs only, not vertices nor debugIds
Polygon.prototype.render = function(lineColorStr = undefined, fillColorStr = undefined)
{
	if (lineColorStr == undefined && fillColorStr == undefined)
	{
		lineColorStr = '#FF0000FF';
	}
	
	ctx.beginPath();
	for(let i = 0; i < this.vertices.length+1; ++i){
		let i1 = i % this.vertices.length;
		if (i == 0)
		{
			ctx.moveTo(this.vertices[i].x, this.vertices[i].y);
		}
		else
		{
			ctx.lineTo(this.vertices[i1].x, this.vertices[i1].y);
		}
	}
	if (lineColorStr != undefined)
	{
		ctx.strokeStyle = lineColorStr;
		ctx.stroke();
	}
	
	if (fillColorStr != undefined){
		ctx.fillStyle = fillColorStr;
		ctx.fill();
	}
}

// return new rotated Poylgon; center is vec2
Polygon.prototype.rotate = function(thetaRad, center)
{
	return new Polygon(this.vertices.map(function(v){
		let v1 = v.subtract(center);
		let xR = v1.x*Math.cos(thetaRad) - v1.y*Math.sin(thetaRad);
		let yR = v1.x*Math.sin(thetaRad) + v1.y*Math.cos(thetaRad);
		return new vec2(xR, yR).add(center);
	}));
}

// return new translated polygon
Polygon.prototype.translate = function(offsetVec)
{
	return new Polygon(this.vertices.map(v => v.add(offsetVec)));
}

// return new scaled polygon
Polygon.prototype.scale = function(scale)
{
	return new Polygon(this.vertices.map(v => v.mult(scale)));
}

// render debugIds ONLY; do not render polygon vertices nor polygon lineSegs nor polygon fill
Polygon.prototype.render_debug_ids = function(colorStr = '#DD00CCFF')
{
	for(let i in this.vertices)
	{
		this.vertices[i].render_text(v.debugId, GREY);
	}
}

// returns Polygon object
Polygon.create_polygon_from_rect = function(rect)
{
	return new Polygon([new vec2(rect.x, rect.y),
						new vec2(rect.x+rect.w, rect.y),
						new vec2(rect.x+rect.w, rect.y+rect.h),
						new vec2(rect.x, rect.y+rect.h)]);
}

// returns boolean whether *this* and arg Polygon are intersecting
// assumes *this* and arg poly are convex polygons
Polygon.prototype.is_intersecting_convex_polygon = function(poly)
{
	return this.vertices.map((v, i) => {
		let i1 = (i+1) % this.vertices.length;
		let axis = v.subtract(this.vertices[i1]).rotate(Math.PI/2);
		return axis;	// all axes perpendicular to this Polygon
	}).concat(
		poly.vertices.map((v, i) => {
			let i1 = (i+1) % poly.vertices.length;
			let axis = v.subtract(poly.vertices[i1]).rotate(Math.PI/2);
			return axis;	// all axes perpendicular to arg Polygon
		})
	).filter(axis => !axis.is_zero()).every(axis => {
		let dpSelf = this.vertices.map(v => vec2.dot(v, axis));
		let dpPoly = poly.vertices.map(v => vec2.dot(v, axis));
		let minSelf = Math.min.apply(undefined, dpSelf);
		let maxSelf = Math.max.apply(undefined, dpSelf);
		let minPoly = Math.min.apply(undefined, dpPoly);
		let maxPoly = Math.max.apply(undefined, dpPoly);
		return minSelf <= maxPoly && minPoly <= maxSelf;
	});
}

// assumes *this* is convex polygon
// returns boolean whether *this* and arg ConvexPolygon are intersecting
// assumes circleRadius > 0
Polygon.prototype.is_intersecting_circle = function(circleCenter, circleRadius)
{
	let circleAxis = this.vertices.map(v => {
		let deltaV = v.subtract(circleCenter);
		return {v: deltaV, distSq: deltaV.len_sq()};
	}).reduce((minDistVecObj, vObj) => minDistVecObj.distSq < vObj.distSq ? minDistVecObj : vObj).v;	// axis connecting circle center and [closest point on this polygon to circle center]
	
	return this.vertices.map((v, i) => {
		let i1 = (i+1) % this.vertices.length;
		let axis = v.subtract(this.vertices[i1]).rotate(Math.PI/2);
		return axis;
	}).concat(circleAxis).filter(v => !v.is_zero()).every(axis => {
		axis = axis.normalize();
		let dpSelf = this.vertices.map(v => vec2.dot(v, axis));
		let dpCirc = [1, -1].map(sign => vec2.dot( circleCenter.add( axis.mult(circleRadius*sign) ), axis ) );
		let minSelf = Math.min.apply(undefined, dpSelf);
		let maxSelf = Math.max.apply(undefined, dpSelf);
		let minCirc = Math.min.apply(undefined, dpCirc);
		let maxCirc = Math.max.apply(undefined, dpCirc);
		return minSelf <= maxCirc && minCirc <= maxSelf;
	});
}

export {Polygon};