import {vec2, Rect, rng, gen_id} from './Geometry.js';
import {Polygon} from './Polygon.js';
import {CANVAS_WIDTH, CANVAS_HEIGHT, ctx} from './Canvas.js';
import {mouseLoc} from './GameEngine.js';

function get_seeded_color_str(seedStr, minVal = 0, maxVal = 256)
{
	return '#' + rng(seedStr, 3).map(x => Math.floor(x*(maxVal - minVal)+minVal).toString(16).padStart(2, '0')).join('');
}

// arg sits is Array of qty 3 of [vec2]s
// this.y is bottom of circumcircle
function VertexEvent(sites = undefined)
{
	if (sites == undefined)
	{
		throw 'undefined sites';
	}
	this.sites = sites.slice();
	
	let pA = sites[0].add(sites[1]).mult(0.5);
	let pB = sites[1].add(sites[2]).mult(0.5);
	let pp = pB.subtract(pA);
	let vA = sites[0].subtract(sites[1]).rotate(Math.PI/2);
	let vB = sites[1].subtract(sites[2]).rotate(Math.PI/2);
	let det = vA.x*-vB.y + vB.x*vA.y;	// cramer's method for solving pA+tA*vA == pB*tB*vB
	const EPSILON = 1e-6;
	if (Math.abs(det) < EPSILON)	// filters out parallel [and/or] degenerate {pA, pB}
	{
		vec2.call(this, undefined, undefined);
		this.debugId = 'E__' + this.get_hash();
		this.circumcenter = undefined;
	}
	else
	{
		let tA = (pp.x*-vB.y + vB.x*pp.y)/det;
		// let tB = (vA.x*pp.y - pp.x*vA.y)/det;
		this.circumcenter = vA.mult(tA).add(pA);
		
		this.radius = sites[0].subtract(this.circumcenter).len();
		vec2.call(this, this.circumcenter.x, this.circumcenter.y + this.radius);
		this.debugId = 'E__' + this.get_hash();
	}
}
VertexEvent.prototype = Object.create(vec2.prototype);

VertexEvent.prototype.get_hash = function()
{
	this.sites.sort((a, b) => a.debugId < b.debugId ? -1 : (a.debugId > b.debugId ? +1 : 0));
	return this.sites.map(site => site.debugId).join(',');
}

VertexEvent.prototype.contains_all = function(vecArr)
{
	return vecArr.every(v =>
		this.sites.some(site => site.debugId == v.debugId)
	);
}

VertexEvent.prototype.get_3rd_site = function(site1, site2)
{
	if (!this.contains_all([site1, site2]))
	{
		throw `expected ${this.get_hash()} to contain ${site1.debugId} and ${site1.debugId}`;
	}
	for (let i = 0; i < 3; ++i)
	{
		if (this.sites[i].debugId != site1.debugId && this.sites[i].debugId != site2.debugId)
		{
			return this.sites[i];
		}
	}
	throw 'invalid vertex event configuration';
}

function Parabola()
{
	
}
Parabola.EPSILON = 1e-6;

// math function
Parabola.func = function(focus, directrixY, x)
{
	return ((x-focus.x)**2 - (directrixY**2-focus.y**2))/(2*(focus.y-directrixY));
};

// param focus is vec2
Parabola.render = function(focus, directrixY, mustRenderFocus = false, mustRenderDirectrix = false, colorStr = undefined)
{
	const minX = -CANVAS_WIDTH;
	const maxX = 2*CANVAS_WIDTH;
	const deltaX = 2.5;
	ctx.strokeStyle = colorStr ?? '#FFFF88';
	ctx.beginPath();
	for(let i = 0; i < Math.ceil(maxX-minX)/deltaX; ++i)
	{
		let x = minX + deltaX*i;
		let y = Parabola.func(focus, directrixY, x);
		if (i == 0)
		{
			ctx.moveTo(x, y);
		}
		else
		{
			ctx.lineTo(x, y);
		}
	}
	ctx.stroke();
	if (mustRenderFocus)
	{
		focus.render_ring(colorStr ?? '#FFFFFF', 8);
		focus.render_debug_id(colorStr ?? '#FFFFFF');
	}
	
	if (mustRenderDirectrix)
	{
		ctx.beginPath();
		ctx.moveTo(minX, directrixY);
		ctx.lineTo(maxX, directrixY);
		ctx.stroke();
	}
};

// returns x-value of intersection when going from left to right from parabola1 to parabola2
// returns undefined if no such intersection exists
Parabola.get_intersection_x = function(focus1, focus2, directrixY, mustRender = false)
{
	let intersectionX;
	if (Math.abs(focus1.y - focus2.y) < Parabola.EPSILON)
	{
		intersectionX = focus1.x < focus2.x ? 0.5*(focus1.x + focus2.x) : undefined;
	}
	/*
	else if(Math.abs(focus1.x - focus2.x) < Parabola.EPSILON)
	{
		console.log('here', focus1.x);
		intersectionX = focus1.x;
	}
	*/
	else
	{
		let d1 = focus1.y - directrixY;
		let d2 = focus2.y - directrixY;
		let a = d2-d1;
		let b = 2*(d1*focus2.x - d2*focus1.x);
		let rhs = d2*(directrixY**2-focus1.y**2) - d1*(directrixY**2-focus2.y**2);
		let c = d2*focus1.x**2 - d1*focus2.x**2 - rhs;
		let discrim = b**2 - 4*a*c;
		if (discrim >= 0.0)
		{
			let x1 = (-b - Math.sqrt(discrim))/(2*a);
			let x2 = (-b + Math.sqrt(discrim))/(2*a);
			let xLeft  = Math.min(x1, x2);
			let xRight = Math.max(x1, x2);
			intersectionX = Math.abs(d2) < Math.abs(d1) ? xLeft : xRight;  // if 2nd parabola is sharper, then return left intersection. And vice versa
		}
		// else intersectionsX remains empty
	}
	if (mustRender && intersectionX != undefined)
	{
		let y = Parabola.func(focus1, directrixY, intersectionX);
		new vec2(x, y).render_ring('#33FF55', 9);
	}
	return intersectionX;
};

// constructor & setup
// arg sites is Array of vec2
function Voronoi(sites)
{
	if (!sites)
	{
		sites = [];
	}
	this.sites = sites.slice();	// Array of vec2
	this.voronoiPolygons = [];
	
	// add border sites so that valid VertexEvents will generate that are outside the screen, to cover the entire screen.
	let idGen = gen_id(0, 'v_');
	const BORDER = 30.0;
	this.sites.push(new vec2(CANVAS_WIDTH/2, -CANVAS_HEIGHT*2-BORDER*2.01, idGen.next().value));	// highest site
	this.sites.push(new vec2(-CANVAS_WIDTH*2-BORDER, CANVAS_HEIGHT/2-BORDER, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH*3+BORDER, CANVAS_HEIGHT/2+10.0, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH/2, CANVAS_HEIGHT*3+BORDER, idGen.next().value));
	
	this.sites.push(new vec2(-CANVAS_WIDTH*2-BORDER, -CANVAS_HEIGHT*2-BORDER, idGen.next().value));
	this.sites.push(new vec2(-CANVAS_WIDTH*2-BORDER, CANVAS_HEIGHT*3+BORDER, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH*3+BORDER, CANVAS_HEIGHT*3+BORDER, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH*3+BORDER, -CANVAS_HEIGHT*2-BORDER, idGen.next().value));
	
	/*
	this.sites.push(new vec2(CANVAS_WIDTH/2, 0, idGen.next().value));	// one single site must be higher than all other sites
	this.sites.push(new vec2(0, CANVAS_HEIGHT/2, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH, CANVAS_HEIGHT/2+10.0, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH/2, CANVAS_HEIGHT, idGen.next().value));
	
	this.sites.push(new vec2(0, 10, idGen.next().value));
	this.sites.push(new vec2(0, CANVAS_HEIGHT, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH, CANVAS_HEIGHT, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH, 10, idGen.next().value));
	*/
	/*
	this.sites.push(new vec2(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH/2, CANVAS_HEIGHT/2-30, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH/2-30, CANVAS_HEIGHT/2+30, idGen.next().value));
	this.sites.push(new vec2(CANVAS_WIDTH/2+40, CANVAS_HEIGHT/2+30, idGen.next().value));
	*/
	
	// delete duplicate sites
	const EPSILON = 1e-6;
	for(let i = 0; i < this.sites.length; ++i)
	{
		for(let j = i+1; j < this.sites.length; ++j)
		{
			if ( vec2.is_same_loc(this.sites[i], this.sites[j]) )
			{
				this.sites.splice(j, 1);
				--j;
			}
		}
	}
	
	let yComparator = (a, b) => a.y == b.y ? a.x - b.x : a.y - b.y;
	this.sites.sort(yComparator);
	if (Math.abs(this.sites[0].y - this.sites[1].y) < EPSILON)
	{
		throw 'need topmost site to not have any other sites at the same y-level, otherwise initial beachLine arcs will not generate properly';
	}

	const IS_DEBUG_MODE = false;
	let sweepY = -CANVAS_HEIGHT*99999;
	let beachLine = [];	// Array of vec2 SiteEvents and VertexEvents
	this.voronoiVertexEvents = [];
	let eventList = this.sites.slice();	// Array of vec2 SiteEvents and VertexEvents
	while(eventList.length > 0)
	{
		eventList.sort(yComparator);
		let firstEvent = eventList[0];
		eventList.splice(0, 1);
		if (IS_DEBUG_MODE)
		{
			console.log('new event:', firstEvent, firstEvent.get_hash?.());
		}
		if (sweepY > firstEvent.y)
		{
			continue;
		}
		sweepY = firstEvent.y;
		let newVEs = [];
		if (firstEvent instanceof VertexEvent)
		{
			// any 3 consecutive beachLine arcs that are the vertexEvent's sites are deleted.
			for(let i = 0; i < beachLine.length-2; ++i)
			{
				//console.log('comparing hashes:', firstEvent.get_hash(), '/', new VertexEvent(beachLine.slice(i, i+3)).get_hash());
				//console.log(beachLine[i+0].debugId, beachLine[i+1].debugId, Parabola.get_intersection_x(beachLine[i+0], beachLine[i+1], sweepY), beachLine[i+1].debugId, beachLine[i+2].debugId, Parabola.get_intersection_x(beachLine[i+1], beachLine[i+2], sweepY), Parabola.get_intersection_x(beachLine[i+1], beachLine[i+2], sweepY) - Parabola.get_intersection_x(beachLine[i+0], beachLine[i+1], sweepY), Parabola.EPSILON);
				if (firstEvent.debugId == new VertexEvent(beachLine.slice(i, i+3)).debugId &&
				
				// clarifies whether to delete arc b1 or arc b2 when beachline is [a, b1, c, b2, a] and encountered VertexEvent has sites [a,b,c]
				Parabola.get_intersection_x(beachLine[i+1], beachLine[i+2], sweepY) -
				Parabola.get_intersection_x(beachLine[i+0], beachLine[i+1], sweepY) < Parabola.EPSILON)
				{
					if (IS_DEBUG_MODE)
					{
						console.log('submitted vertex event', firstEvent.get_hash());
					}
					this.voronoiVertexEvents.push(firstEvent);
					beachLine.splice(i+1, 1);
					
					if (IS_DEBUG_MODE)
					{
						console.log('after removing vertexEvent beachArc:', beachLine.map(b => b.debugId));
					}
					
					// create vertex events from reduced beachline
					if (i-1 >= 0)
					{
						newVEs.push( new VertexEvent( beachLine.slice(i-1, i-1+3) ) );
					}
					if (i+2 < beachLine.length)
					{
						newVEs.push( new VertexEvent( beachLine.slice(i, i+3) ) );
					}
					break;
				}
			} 
			// otherwise ignore vertex event if [3 consecutive arcs] not found in beachLine; this means firstEvent is not a final vertex
		}
		else	// SiteEvent
		{
			if (beachLine.length == 0)
			{
				
				if (IS_DEBUG_MODE)
				{
					console.log('pushing', firstEvent.debugId, 'to empty beachline');
				}
				beachLine.push(firstEvent);				
				if (IS_DEBUG_MODE)
				{
					console.log('beachLine:', beachLine.map(b => b.debugId));
				}
			}
			else if(beachLine.length == 1)
			{
				if (IS_DEBUG_MODE)
				{
					console.log('splicing', firstEvent.debugId, 'into', beachLine[0].debugId);
				}
				beachLine.push(firstEvent, beachLine[0]);
				if (IS_DEBUG_MODE)
				{
					console.log('beachLine:', beachLine.map(b => b.debugId));
				}
			}
			else	// nonEmpty beachline
			{
				let prevIntesectionX = -Infinity;
				for(let i = 0; i < beachLine.length; ++i)
				{
					let intersectionX;
					if (i < beachLine.length-1)
					{
						intersectionX = Parabola.get_intersection_x(beachLine[i], beachLine[i+1], sweepY);
						/*
						let intersectionsX = Parabola.get_intersections_x(beachLine[i], beachLine[i+1], sweepY);
						if (IS_DEBUG_MODE)
						{
							//console.log('intersectionsX:', intersectionsX, 'from', beachLine[i], beachLine[i+1]);
						}
						let deltaY = beachLine[i].y - beachLine[i+1].y;
						if (Math.abs(deltaY) < Parabola.EPSILON)
						{
							if (intersectionsX.middle == undefined)
							{
								console.log('expected equal-height intersection to exist btwn', beachLine[i], beachLine[i+1], sweepY);
								throw new Error('error');
							}
							intersectionX = intersectionsX.middle;
						}
						else if(deltaY > 0) // (i) is sharper than (i+1)
						{
							console.assert(intersectionsX.right != undefined, 'expected right intersection to exist');
							intersectionX = intersectionsX.right;
						}
						else	// deltaY < 0; (i+1) is sharper than (i)
						{
							console.assert(intersectionsX.left != undefined, 'expected left intersection to exist');
							intersectionX = intersectionsX.left;
						}
						*/
					}
					else	// i == beachLine.length-1
					{
						intersectionX = Infinity;
					}
					//console.log(i, intersectionX);
					
					// beachLine[... , i-1, i, i+1, ...] becomes [... , i-1, i, new, i, i+1, ...]
					if (firstEvent.x < intersectionX)
					{
						beachLine.splice(i, 0, beachLine[i], firstEvent);						
						if (IS_DEBUG_MODE)
						{
							console.log('post spliced multiarc:', beachLine.map(b => b.debugId));
						}
						if (i-1 >= 0)
						{
							newVEs.push( new VertexEvent( beachLine.slice(i-1, i-1+3) ) );
						}
						if (i+3 < beachLine.length)
						{
							newVEs.push( new VertexEvent( beachLine.slice(i+1, i+1+3) ) );
						}
						break;
					}
				}	// end beachLine
			}	// end nonEmpty beachline
		}	// end SiteEvent
		
		newVEs.map(ve => {
			if (ve && ve.circumcenter && 
			this.voronoiVertexEvents.every(ve0 => ve0.debugId != ve.debugId) )	// same vertexevent trio might be encountered multiple times during fortune sweep algorithm
			{
				eventList.push(ve);
				if (IS_DEBUG_MODE)
				{
					console.log('added vertex event', ve.get_hash(), ve);
				}
			}
		});
	}	// end eventList
	
	if (IS_DEBUG_MODE)
	{
		console.log('\nConverting submitted vertex events to polygon vertices\n\n');
	}
	
	// convert VertexEvents into polygons
	this.voronoiPolygons = [];
	this.sites.map(polygonSite => {
		// identify polygon vertices touching polygonSite starting at currSite and repeatedly drawing line segments toward the VertexElement that shares 'sharedSite'
		let polygonVEs = [];
		let polygonFirstVertex = this.voronoiVertexEvents.find(ve => ve.contains_all([polygonSite]));
		if (polygonFirstVertex == undefined)
		{
			console.log(this.voronoiVertexEvents);
			throw 'why';
		}
		polygonVEs.push(polygonFirstVertex);
		let polygonCurrVertex = polygonFirstVertex;
		let sharedSite = polygonFirstVertex.sites[0];
		if (sharedSite.debugId == polygonSite.debugId)
		{
			sharedSite = polygonFirstVertex.sites[1];
		}
		if (IS_DEBUG_MODE)
		{
			console.log('creating polygon for site', polygonSite.debugId);
			console.log('firstVertex ', polygonFirstVertex.debugId);
			console.log('first sharedSite ', sharedSite.debugId);
		}
		
		let isValidPolygon = true;
		const MAX_TEST_COUNT = 40;
		let testCount = 0;
		while(++testCount < MAX_TEST_COUNT)
		{
			let nextVE = this.voronoiVertexEvents.find(ve => ve.contains_all([polygonSite, sharedSite]) && ve.debugId != polygonCurrVertex.debugId); // there exist at most 2 vertexEvents that share both polygonSite and shareSite; we want the [vertexEvent satisfying this criterion] that is not polygonCurrVertex
			if (!nextVE)
			{
				isValidPolygon = false;
				if (IS_DEBUG_MODE)
				{
					console.log('polygon', polygonSite.debugId, 'aborted because impossible');
				}
				break;	// cannot complete polygon
			}
			if (nextVE.debugId == polygonFirstVertex.debugId)
			{
				if (IS_DEBUG_MODE)
				{
					console.log('polygon', polygonSite.debugId, 'completed');
				}
				break;	// polygon is completed
			}
			if (IS_DEBUG_MODE)
			{
				console.log('line segment to', nextVE.debugId, 'across sharedSite', sharedSite.debugId);
			}
			polygonVEs.push(nextVE);
			sharedSite = nextVE.get_3rd_site(polygonSite, sharedSite);
			polygonCurrVertex = nextVE;
		}
		if (testCount >= MAX_TEST_COUNT)
		{
			throw 'exceeded max iterations';
		}
		
		if (isValidPolygon && polygonVEs.length > 2)
		{
			if (IS_DEBUG_MODE)
			{
				console.log('created polygon for site', polygonSite.debugId, polygonVEs);
			}
			let polygon = new Polygon(polygonVEs.map(ve => ve.circumcenter));
			polygon.debugId = polygonSite.debugId;
			this.voronoiPolygons.push(polygon);
		}
	});
}

Voronoi.prototype.render = function()
{
	this.sites.map(site => {
		site.render_solid('#FF00FF', 4);
		//ctx.font = '20px Arial';
		//site.render_debug_id('#FF00FF');
	});
	ctx.strokeStyle = '#FF00FF';
	ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
	
	/*
	// render parabolas
	this.sites.map(site => {
		let colorStr = get_seeded_color_str(site.debugId, 130, 256);
		Parabola.render(site, mouseLoc.y, true, true, colorStr);
	});
	*/
	
	/*
	// render Vertex Events
	this.voronoiVertexEvents.map(ve => {
		//ve.render_solid('white');
		let vc = ve.circumcenter.clone();
		vc.debugId = ve.debugId;
		vc.render_debug_id('white');
		//vc.render_ring('#ffffff80', ve.radius);
		vc.render_solid('#ffffff80', 3);
	});
	*/
	this.voronoiPolygons.map(p => p.render('white', get_seeded_color_str(p.debugId)+'80'));
}

export {Voronoi};