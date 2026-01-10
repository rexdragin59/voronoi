const CANVAS_WIDTH = Math.min(800, screen.width*13/14);	// mobile-friendly
const CANVAS_HEIGHT = Math.min(480, screen.height*13/14);

let canvas = undefined;
let ctx = undefined;

// returns an Image(), possibly not yet loaded
function load_image(filepath){
	var img = document.createElement("img");
	img.src = filepath;
	return img;
}

// Blit an image to the canvas
// alpha is a float in the range [0, 1]
function apply_image(img, x, y, alpha = 1.0){
	if (img.complete || img instanceof HTMLCanvasElement){
		if (alpha == 1.0){
			ctx.drawImage(img, x, y);
		}else{
			let cv = document.createElement("canvas");
			cv.width = img.width;
			cv.height = img.height;
			
			let cx = cv.getContext("2d");
			cx.globalAlpha = alpha;
			cx.drawImage(img, 0, 0);
			ctx.drawImage(cv, x, y);	// must render to a 2nd canvas and then render the 2nd canvas to the screen, since globalAlpha is the only way to use transparency
		}
	}else{
		throw "cannot draw non-loaded image!";
	}
}

// Blit frontImg onto rearImg with frontImg's alpha in the range [0, 1]
// if srcRect is undefined, then blit [the entire frontImg] onto rearImg
// returns new image
function apply_image_to_image(frontImg, rearImg, alpha, srcRect, dstRect){
	if (!(frontImg.complete || frontImg instanceof HTMLCanvasElement) || !(rearImg.complete || rearImg instanceof HTMLCanvasElement)){
		throw "cannot draw non-loaded image!";
	}
		
	let cv = document.createElement("canvas");
	cv.width = rearImg.width;
	cv.height = rearImg.height;
	let cx = cv.getContext("2d");
	cx.drawImage(rearImg, 0, 0);
	if (alpha > 0.0){
		cx.globalAlpha = alpha;
		if (srcRect != undefined){
			cx.drawImage(frontImg, srcRect.x, srcRect.y, srcRect.w, srcRect.h, dstRect.x, dstRect.y, dstRect.w, dstRect.h);
		}else{
			cx.drawImage(frontImg, dstRect.x, dstRect.y, dstRect.w, dstRect.h);
		}
	}
	return cv;
}

// apply image to screen with alpha in [0, 1]
// must specify srcRect and dstRect
function apply_image_precise(img, alpha, srcRect, dstRect){
	if (img.complete || img instanceof HTMLCanvasElement){
		if (alpha == 1.0){
			ctx.drawImage(img, srcRect.x, srcRect.y, srcRect.w, srcRect.h, dstRect.x, dstRect.y, dstRect.w, dstRect.h);
		}else if(alpha > 0.0){
			let cv = document.createElement("canvas");
			cv.width = img.width;
			cv.height = img.height;
			
			let cx = cv.getContext("2d");
			cx.globalAlpha = alpha;
			cx.drawImage(img, 0, 0);
			ctx.drawImage(cv, srcRect.x, srcRect.y, srcRect.w, srcRect.h, dstRect.x, dstRect.y, dstRect.w, dstRect.h);
		}
	}else{
		throw "cannot draw non-loaded image!";
	}
}

// Blit frontImg onto rearImg with frontImg's alpha in the range [0, 1]
// returns temporary new image
//     "temporary" meaning the returned image is reset each time you call apply_image_to_image_temp()
// doesn't affect original frontImg nor rearImg
// if rearOnlyDst is true, result is only the portion of the combined image delineated by dstRect, including [area in frontImg but not in rearImg]
// if rearOnlyDst is false, result is the entire combined image
function apply_image_to_image_temp(frontImg, rearImg, alpha, srcRect, dstRect, rearOnlyDst = false){
	if (!(frontImg.complete || frontImg instanceof HTMLCanvasElement) || !(rearImg.complete || rearImg instanceof HTMLCanvasElement)){
		throw "cannot draw non-loaded image!";
	}
	if (rearOnlyDst){
		tempCv.width = dstRect.w;
		tempCv.height = dstRect.h;
		tempCx.globalAlpha = 1.0;
		tempCx.drawImage(rearImg, 0, 0);
		tempCx.globalAlpha = alpha;
		tempCx.drawImage(frontImg, srcRect.x, srcRect.y, srcRect.w, srcRect.h, 0, 0, dstRect.w, dstRect.h);
	}else{
		tempCv.width = rearImg.width;
		tempCv.height = rearImg.height;
		tempCx.globalAlpha = 1.0;
		tempCx.drawImage(rearImg, 0, 0);
		tempCx.globalAlpha = alpha;
		tempCx.drawImage(frontImg, srcRect.x, srcRect.y, srcRect.w, srcRect.h, dstRect.x, dstRect.y, dstRect.w, dstRect.h);
	}
	return tempCv;
}

function convert_image_to_canvas(img){
	if (img instanceof HTMLCanvasElement){
		return img;
	}else if(!img.complete){
		throw "cannot convert non-loaded image to canvas!";
	}
	
	var cv = document.createElement("canvas");	// use this canvas instead of creating a new canvas every time you blit transparency
	cv.width = img.width;
	cv.height = img.height;
	var cx = cv.getContext("2d");
	cx.drawImage(img, 0, 0);
	return cv;
}

function setup_canvas()
{
	canvas = document.getElementById("myCanvas");
	canvas.width = CANVAS_WIDTH;
	canvas.height = CANVAS_HEIGHT;
	ctx = canvas.getContext("2d");
	canvas.style.width = CANVAS_WIDTH.toString() + "px";
	canvas.style.height = CANVAS_HEIGHT.toString() + "px";
}

export {load_image, apply_image, apply_image_to_image, apply_image_precise, apply_image_to_image_temp, convert_image_to_canvas, setup_canvas,

CANVAS_WIDTH,
CANVAS_HEIGHT,

canvas, ctx};