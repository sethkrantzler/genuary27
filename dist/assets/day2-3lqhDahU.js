import{A as o,C as d,D,E,F as i,I as a,L as e,M as s,N as c,O as l,P as u,R as t,S,T as p,_ as m,a as N,b as g,c as _,d as v,f as y,g as b,h,i as f,j,k,l as T,m as ee,o as n,p as Z,r as O,s as M,u as A,v as C,w,x,y as P}from"./main-wzHAG3FC.js";import{n as F,t as I}from"./PromptHint-Dgd5rCkp.js";var L=Object.defineProperty,R=(e,t,n)=>(((e,t,n)=>t in e?L(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),z=class{constructor(){R(this,`enabled`,!0),R(this,`needsSwap`,!0),R(this,`clear`,!1),R(this,`renderToScreen`,!1)}setSize(e,t){}render(e,t,n,r,i){console.error(`THREE.Pass: .render() must be implemented in derived pass.`)}dispose(){}},B=class{constructor(e){R(this,`camera`,new d(-1,1,1,-1,0,1)),R(this,`geometry`,new p(2,2)),R(this,`mesh`),this.mesh=new g(this.geometry,e)}get material(){return this.mesh.material}set material(e){this.mesh.material=e}dispose(){this.mesh.geometry.dispose()}render(e){e.render(this.mesh,this.camera)}},V=Object.defineProperty,H=(e,t,n)=>(((e,t,n)=>t in e?V(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),te=class extends z{constructor(e,t=`tDiffuse`){super(),H(this,`textureID`),H(this,`uniforms`),H(this,`material`),H(this,`fsQuad`),this.textureID=t,e instanceof j?(this.uniforms=e.uniforms,this.material=e):(this.uniforms=c.clone(e.uniforms),this.material=new j({defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new B(this.material)}render(e,t,n){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=n.texture),this.fsQuad.material=this.material,this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil)),this.fsQuad.render(e)}dispose(){this.fsQuad.dispose(),this.material.dispose()}},U={uniforms:{tDiffuse:{value:null},tDisp:{value:null},byp:{value:0},amount:{value:.08},angle:{value:.02},seed:{value:.02},seed_x:{value:.02},seed_y:{value:.02},distortion_x:{value:.5},distortion_y:{value:.6},col_s:{value:.05}},vertexShader:`
		varying vec2 vUv;

		void main() {
			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
		}
	`,fragmentShader:`
		uniform int byp; //should we apply the glitch ?
		uniform sampler2D tDiffuse;
		uniform sampler2D tDisp;
		uniform float amount;
		uniform float angle;
		uniform float seed;
		uniform float seed_x;
		uniform float seed_y;
		uniform float distortion_x;
		uniform float distortion_y;
		uniform float col_s;

		varying vec2 vUv;

		float rand(vec2 co){
			return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
		}

		void main() {
			if(byp<1) {
				vec2 p = vUv;
				float xs = floor(gl_FragCoord.x / 0.5);
				float ys = floor(gl_FragCoord.y / 0.5);
		//based on staffantans glitch shader for unity https://github.com/staffantan/unityglitch
				vec4 normal = texture2D (tDisp, p*seed*seed);
				if(p.y<distortion_x+col_s && p.y>distortion_x-col_s*seed) {
					if(seed_x>0.){
						p.y = 1. - (p.y + distortion_y);
					}
					else {
						p.y = distortion_y;
					}
				}
				if(p.x<distortion_y+col_s && p.x>distortion_y-col_s*seed) {
					if(seed_y>0.){
						p.x=distortion_x;
					}
					else {
						p.x = 1. - (p.x + distortion_x);
					}
				}
				p.x+=normal.x*seed_x*(seed/5.);
				p.y+=normal.y*seed_y*(seed/5.);
		//base from RGB shift shader
				vec2 offset = amount * vec2( cos(angle), sin(angle));
				vec4 cr = texture2D(tDiffuse, p + offset);
				vec4 cga = texture2D(tDiffuse, p);
				vec4 cb = texture2D(tDiffuse, p - offset);
				gl_FragColor = vec4(cr.r, cga.g, cb.b, cga.a);
		//add noise
				vec4 snow = 200.*amount*vec4(rand(vec2(xs * seed,ys * seed*50.))*0.2);
				gl_FragColor = gl_FragColor+ snow;
			}
			else {
				gl_FragColor=texture2D (tDiffuse, vUv);
			}
		}
`},ne=Object.defineProperty,W=(e,t,n)=>(((e,t,n)=>t in e?ne(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),re=class extends z{constructor(e=64){super(),W(this,`material`),W(this,`fsQuad`),W(this,`goWild`),W(this,`curF`),W(this,`randX`),W(this,`uniforms`),this.uniforms=c.clone(U.uniforms),this.uniforms.tDisp.value=this.generateHeightmap(e),this.material=new j({uniforms:this.uniforms,vertexShader:U.vertexShader,fragmentShader:U.fragmentShader}),this.fsQuad=new B(this.material),this.goWild=!1,this.curF=0,this.generateTrigger()}render(e,t,n){this.uniforms.tDiffuse.value=n.texture,this.uniforms.seed.value=Math.random(),this.uniforms.byp.value=0,this.curF%this.randX==0||this.goWild==1?(this.uniforms.amount.value=Math.random()/30,this.uniforms.angle.value=P.randFloat(-Math.PI,Math.PI),this.uniforms.seed_x.value=P.randFloat(-1,1),this.uniforms.seed_y.value=P.randFloat(-1,1),this.uniforms.distortion_x.value=P.randFloat(0,1),this.uniforms.distortion_y.value=P.randFloat(0,1),this.curF=0,this.generateTrigger()):this.curF%this.randX<this.randX/5?(this.uniforms.amount.value=Math.random()/90,this.uniforms.angle.value=P.randFloat(-Math.PI,Math.PI),this.uniforms.distortion_x.value=P.randFloat(0,1),this.uniforms.distortion_y.value=P.randFloat(0,1),this.uniforms.seed_x.value=P.randFloat(-.3,.3),this.uniforms.seed_y.value=P.randFloat(-.3,.3)):this.goWild==0&&(this.uniforms.byp.value=1),this.curF++,this.renderToScreen?e.setRenderTarget(null):(e.setRenderTarget(t),this.clear&&e.clear()),this.fsQuad.render(e)}generateTrigger(){this.randX=P.randInt(120,240)}generateHeightmap(e){let t=new Float32Array(e*e),n=e*e;for(let e=0;e<n;e++){let n=P.randFloat(0,1);t[e]=n}let r=new y(t,e,e,l,h);return r.needsUpdate=!0,r}},G={uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`
    varying vec2 vUv;

    void main() {

    	vUv = uv;
    	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

    }
  `,fragmentShader:`
    uniform float opacity;

    uniform sampler2D tDiffuse;

    varying vec2 vUv;

    void main() {

    	vec4 texel = texture2D( tDiffuse, vUv );
    	gl_FragColor = opacity * texel;

    }
  `},ie={shaderID:`luminosityHighPass`,uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new v(0)},defaultOpacity:{value:0}},vertexShader:`
    varying vec2 vUv;

    void main() {

    	vUv = uv;

    	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

    }
  `,fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform vec3 defaultColor;
    uniform float defaultOpacity;
    uniform float luminosityThreshold;
    uniform float smoothWidth;

    varying vec2 vUv;

    void main() {

    	vec4 texel = texture2D( tDiffuse, vUv );

    	vec3 luma = vec3( 0.299, 0.587, 0.114 );

    	float v = dot( texel.xyz, luma );

    	vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

    	float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

    	gl_FragColor = mix( outputColor, texel, alpha );

    }
  `},ae=Object.defineProperty,oe=(e,t,n)=>(((e,t,n)=>t in e?ae(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),se=(()=>{let e=class extends z{constructor(e,t,n,r){super(),this.strength=t===void 0?1:t,this.radius=n,this.threshold=r,this.resolution=e===void 0?new u(256,256):new u(e.x,e.y),this.clearColor=new v(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let o=Math.round(this.resolution.x/2),s=Math.round(this.resolution.y/2);this.renderTargetBright=new a(o,s,{type:m}),this.renderTargetBright.texture.name=`UnrealBloomPass.bright`,this.renderTargetBright.texture.generateMipmaps=!1;for(let e=0;e<this.nMips;e++){let t=new a(o,s,{type:m});t.texture.name=`UnrealBloomPass.h`+e,t.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(t);let n=new a(o,s,{type:m});n.texture.name=`UnrealBloomPass.v`+e,n.texture.generateMipmaps=!1,this.renderTargetsVertical.push(n),o=Math.round(o/2),s=Math.round(s/2)}let l=ie;this.highPassUniforms=c.clone(l.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new j({uniforms:this.highPassUniforms,vertexShader:l.vertexShader,fragmentShader:l.fragmentShader,defines:{}}),this.separableBlurMaterials=[];let d=[3,5,7,9,11];o=Math.round(this.resolution.x/2),s=Math.round(this.resolution.y/2);for(let e=0;e<this.nMips;e++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(d[e])),this.separableBlurMaterials[e].uniforms.texSize.value=new u(o,s),o=Math.round(o/2),s=Math.round(s/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=t,this.compositeMaterial.uniforms.bloomRadius.value=.1,this.compositeMaterial.needsUpdate=!0;let S=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=S,this.bloomTintColors=[new i(1,1,1),new i(1,1,1),new i(1,1,1),new i(1,1,1),new i(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;let p=G;this.copyUniforms=c.clone(p.uniforms),this.copyUniforms.opacity.value=1,this.materialCopy=new j({uniforms:this.copyUniforms,vertexShader:p.vertexShader,fragmentShader:p.fragmentShader,blending:2,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new v,this.oldClearAlpha=1,this.basic=new x,this.fsQuad=new B(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.materialCopy.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,t){let n=Math.round(e/2),r=Math.round(t/2);this.renderTargetBright.setSize(n,r);for(let e=0;e<this.nMips;e++)this.renderTargetsHorizontal[e].setSize(n,r),this.renderTargetsVertical[e].setSize(n,r),this.separableBlurMaterials[e].uniforms.texSize.value=new u(n,r),n=Math.round(n/2),r=Math.round(r/2)}render(t,n,r,i,a){t.getClearColor(this._oldClearColor),this.oldClearAlpha=t.getClearAlpha();let o=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=r.texture,t.setRenderTarget(null),t.clear(),this.fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=r.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this.fsQuad.render(t);let s=this.renderTargetBright;for(let n=0;n<this.nMips;n++)this.fsQuad.material=this.separableBlurMaterials[n],this.separableBlurMaterials[n].uniforms.colorTexture.value=s.texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[n]),t.clear(),this.fsQuad.render(t),this.separableBlurMaterials[n].uniforms.colorTexture.value=this.renderTargetsHorizontal[n].texture,this.separableBlurMaterials[n].uniforms.direction.value=e.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[n]),t.clear(),this.fsQuad.render(t),s=this.renderTargetsVertical[n];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this.fsQuad.render(t),this.fsQuad.material=this.materialCopy,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?t.setRenderTarget(null):t.setRenderTarget(r),this.fsQuad.render(t),t.setClearColor(this._oldClearColor,this.oldClearAlpha),t.autoClear=o}getSeperableBlurMaterial(e){return new j({defines:{KERNEL_RADIUS:e,SIGMA:e},uniforms:{colorTexture:{value:null},texSize:{value:new u(.5,.5)},direction:{value:new u(.5,.5)}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 texSize;
				uniform vec2 direction;

				float gaussianPdf(in float x, in float sigma) {
					return 0.39894 * exp( -0.5 * x * x/( sigma * sigma))/sigma;
				}
				void main() {
					vec2 invSize = 1.0 / texSize;
					float fSigma = float(SIGMA);
					float weightSum = gaussianPdf(0.0, fSigma);
					vec3 diffuseSum = texture2D( colorTexture, vUv).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianPdf(x, fSigma);
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(e){return new j({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}};return oe(e,`BlurDirectionX`,new u(1,0)),oe(e,`BlurDirectionY`,new u(0,1)),e})(),ce=Object.defineProperty,K=(e,t,n)=>(((e,t,n)=>t in e?ce(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),le=class extends z{constructor(e,t){super(),K(this,`scene`),K(this,`camera`),K(this,`inverse`),this.scene=e,this.camera=t,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,t,n){let r=e.getContext(),i=e.state,a,o;i.buffers.color.setMask(!1),i.buffers.depth.setMask(!1),i.buffers.color.setLocked(!0),i.buffers.depth.setLocked(!0),this.inverse?(a=0,o=1):(a=1,o=0),i.buffers.stencil.setTest(!0),i.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),i.buffers.stencil.setFunc(r.ALWAYS,a,0xffffffff),i.buffers.stencil.setClear(o),i.buffers.stencil.setLocked(!0),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(t),this.clear&&e.clear(),e.render(this.scene,this.camera),i.buffers.color.setLocked(!1),i.buffers.depth.setLocked(!1),i.buffers.stencil.setLocked(!1),i.buffers.stencil.setFunc(r.EQUAL,1,0xffffffff),i.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),i.buffers.stencil.setLocked(!0)}},ue=class extends z{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}},de=Object.defineProperty,q=(e,t,n)=>(((e,t,n)=>t in e?de(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),et=class{constructor(e,t){if(q(this,`renderer`),q(this,`_pixelRatio`),q(this,`_width`),q(this,`_height`),q(this,`renderTarget1`),q(this,`renderTarget2`),q(this,`writeBuffer`),q(this,`readBuffer`),q(this,`renderToScreen`),q(this,`passes`,[]),q(this,`copyPass`),q(this,`clock`),this.renderer=e,t===void 0){let n={minFilter:C,magFilter:C,format:D},r=e.getSize(new u);this._pixelRatio=e.getPixelRatio(),this._width=r.width,this._height=r.height,t=new a(this._width*this._pixelRatio,this._height*this._pixelRatio,n),t.texture.name=`EffectComposer.rt1`}else this._pixelRatio=1,this._width=t.width,this._height=t.height;this.renderTarget1=t,this.renderTarget2=t.clone(),this.renderTarget2.texture.name=`EffectComposer.rt2`,this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,G===void 0&&console.error(`THREE.EffectComposer relies on CopyShader`),te===void 0&&console.error(`THREE.EffectComposer relies on ShaderPass`),this.copyPass=new te(G),this.copyPass.material.blending=0,this.clock=new A}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,t){this.passes.splice(t,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let t=this.passes.indexOf(e);t!==-1&&this.passes.splice(t,1)}isLastEnabledPass(e){for(let t=e+1;t<this.passes.length;t++)if(this.passes[t].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());let t=this.renderer.getRenderTarget(),n=!1,r=this.passes.length;for(let t=0;t<r;t++){let r=this.passes[t];if(r.enabled!==!1){if(r.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(t),r.render(this.renderer,this.writeBuffer,this.readBuffer,e,n),r.needsSwap){if(n){let t=this.renderer.getContext(),n=this.renderer.state.buffers.stencil;n.setFunc(t.NOTEQUAL,1,0xffffffff),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),n.setFunc(t.EQUAL,1,0xffffffff)}this.swapBuffers()}le!==void 0&&(r instanceof le?n=!0:r instanceof ue&&(n=!1))}}this.renderer.setRenderTarget(t)}reset(e){if(e===void 0){let t=this.renderer.getSize(new u);this._pixelRatio=this.renderer.getPixelRatio(),this._width=t.width,this._height=t.height,(e=this.renderTarget1.clone()).setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,t){this._width=e,this._height=t;let n=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(n,r),this.renderTarget2.setSize(n,r);for(let e=0;e<this.passes.length;e++)this.passes[e].setSize(n,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}},tt=Object.defineProperty,J=(e,t,n)=>(((e,t,n)=>t in e?tt(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n)(e,typeof t==`symbol`?t:t+``,n),n),nt=class extends z{constructor(e,t,n,r,i=0){super(),J(this,`scene`),J(this,`camera`),J(this,`overrideMaterial`),J(this,`clearColor`),J(this,`clearAlpha`),J(this,`clearDepth`,!1),J(this,`_oldClearColor`,new v),this.scene=e,this.camera=t,this.overrideMaterial=n,this.clearColor=r,this.clearAlpha=i,this.clear=!0,this.needsSwap=!1}render(e,t,n){let r=e.autoClear;e.autoClear=!1;let i,a=null;this.overrideMaterial!==void 0&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor&&(e.getClearColor(this._oldClearColor),i=e.getClearAlpha(),e.setClearColor(this.clearColor,this.clearAlpha)),this.clearDepth&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:n),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor&&e.setClearColor(this._oldClearColor,i),this.overrideMaterial!==void 0&&(this.scene.overrideMaterial=a),e.autoClear=r}},Y=t(e(),1),X=n(),r=`Accessibility Wizard.png,Add New Hardware.png,Alert.png,Audio CD.png,Backup Wizard.png,Backups.png,Briefcase.png,Camcorder.png,Command Prompt.png,Computer to Computer connection.png,Critical.png,cursor.png,Data Execution Prevention.png,Date and Region.png,Delete Confirmation.png,Delete Internet History.png,Dialer.png,Digital Camera.png,Disk Defragmenter.png,Entire Network.png,Event Viewer.png,Fax Console.png,Freecell.png,Game Controller.png,Internet Hearts.png,Phone.png,recyclebin.png,Unknown Disc.png`.split(`,`),Q=r.map(e=>`/genuary27/images/day2/optimized/${encodeURIComponent(e)}`),rt=r.indexOf(`Critical.png`),it=r.indexOf(`recyclebin.png`),at=`/genuary27/images/bliss.png`,ot=`/genuary27/images/day2/optimized/Windows_9X_BSOD.png`,st=12,ct=160,lt=90,ut=768;function dt(e,t,n=[]){let r=Array.from({length:t},()=>[]),i=Array.from({length:t},(e,t)=>t).filter(e=>!n.includes(e));for(let t=0;t<e;t+=1)r[i[Math.floor(Math.random()*i.length)]].push({branch:Math.floor(Math.random()*4),angle:(Math.random()-.5)*.2,radiusOffset:Math.random()-.5,z:Math.random()*44-32,speedScale:.8+Math.random()*.4,size:.3+Math.random()*.4,rotation:Math.random()*Math.PI*2});return r}function $(e){let t=e.image;return typeof t==`object`&&t&&`width`in t&&`height`in t&&typeof t.width==`number`&&typeof t.height==`number`&&t.height>0?t.width/t.height:1}function en(e,t,n,r,i){let a=n+20,o=e instanceof w?100:90,s=2*Math.tan(P.degToRad(o/2))*a*.42,c=$(t),l=2*Math.tan(P.degToRad(o/2))*a*(r/i),u=r<=ut?l*.8:s*c,d=u/c,S=d*.02,p=d*.1;return{depth:a,width:u,height:d,border:S,titleHeight:p,frameWidth:u+S*2,frameHeight:s+p+S*2,frameCenterY:p/2}}function tn(e,t,n,r,i,a){n.set(Math.sin(e*.73)*.08+a.tiltX,Math.sin(e*.57+.8)*.09+a.tiltY,Math.sin(e*.5)*.28+Math.sin(e*1.15+1.2)*.08+a.tiltZ),r.setFromEuler(n),i.copy(t).multiply(r)}function nn(e,t,n){let r=e-t;if(r<0||r>.55)return{bob:0,scale:0,tiltX:0,tiltY:0,tiltZ:0};let i=Math.exp(-r*9);return{bob:Math.sin(r*55)*i*.06,scale:Math.cos(r*42)*i*n,tiltX:Math.cos(r*53)*i*.04,tiltY:Math.sin(r*47+.7)*i*.035,tiltZ:Math.sin(r*38)*i*.06}}function rn(e){return Math.sin(e*.85)*1.35+Math.sin(e*1.7+.6)*.4}function an({texture:e,falloffScale:t,eatPulse:n,eatScaleStrength:r}){let{camera:a,size:o}=N(),s=Y.useRef(null),c=Y.useMemo(()=>new i,[]),l=Y.useMemo(()=>new i,[]),u=Y.useMemo(()=>new E,[]),d=Y.useMemo(()=>new E,[]),S=Y.useMemo(()=>new ee,[]),p=Y.useMemo(()=>{let e=document.createElement(`canvas`);e.width=512,e.height=64;let t=e.getContext(`2d`);t&&(t.font=`bold 34px Tahoma, Arial, sans-serif`,t.fillStyle=`#ffffff`,t.textBaseline=`middle`,t.fillText(`Y2K - Genuary '27`,4,33));let n=new T(e);return n.colorSpace=k,n},[]),{depth:m,width:g,height:_,border:v,titleHeight:y,frameWidth:b,frameCenterY:h}=en(a,e,t,o.width,o.height),f=o.width<=ut?_:_+y,j=o.width<=ut?0:h,D=_/2+y/2,Z=y*.72,M=y*.68,A=v*.16,C=b/2-v*.42-Z/2,w=C-Z-A,x=w-Z-A,P=-g/2+y*.8,F=Math.max(.1,x-P-Z/2);return Y.useEffect(()=>()=>p.dispose(),[p]),O(({clock:e})=>{if(!s.current)return;let t=nn(e.elapsedTime,n.current,r),i=Math.sin(e.elapsedTime*.7)*.45,o=rn(e.elapsedTime);a.getWorldDirection(c),l.set(0,1,0).applyQuaternion(a.quaternion),s.current.position.copy(a.position).addScaledVector(c,m-.28+o).addScaledVector(l,i+t.bob),tn(e.elapsedTime,a.quaternion,S,d,u,t),s.current.quaternion.copy(u),s.current.scale.setScalar(1+t.scale)}),X.jsxs(`group`,{ref:s,children:[X.jsxs(`mesh`,{position:[-g/2-v/2,j,.14],children:[X.jsx(`boxGeometry`,{args:[v,f,.22]}),X.jsx(`meshBasicMaterial`,{color:`#dedede`})]}),X.jsxs(`mesh`,{position:[g/2+v/2,j,.14],children:[X.jsx(`boxGeometry`,{args:[v,f,.22]}),X.jsx(`meshBasicMaterial`,{color:`#55585d`})]}),X.jsxs(`mesh`,{position:[0,-_/2-v/2,.14],children:[X.jsx(`boxGeometry`,{args:[b,v,.22]}),X.jsx(`meshBasicMaterial`,{color:`#676a6f`})]}),X.jsxs(`mesh`,{position:[0,_/2+y+v/2,.14],children:[X.jsx(`boxGeometry`,{args:[b,v,.22]}),X.jsx(`meshBasicMaterial`,{color:`#eeeeee`})]}),X.jsxs(`mesh`,{position:[-g/2+v*.18,0,.16],children:[X.jsx(`boxGeometry`,{args:[v*.36,_,.08]}),X.jsx(`meshBasicMaterial`,{color:`#f0f0f0`})]}),X.jsxs(`mesh`,{position:[g/2-v*.18,0,.16],children:[X.jsx(`boxGeometry`,{args:[v*.36,_,.08]}),X.jsx(`meshBasicMaterial`,{color:`#47494d`})]}),X.jsxs(`mesh`,{position:[0,_/2-v*.18,.16],children:[X.jsx(`boxGeometry`,{args:[g,v*.36,.08]}),X.jsx(`meshBasicMaterial`,{color:`#f0f0f0`})]}),X.jsxs(`mesh`,{position:[0,-_/2+v*.18,.16],children:[X.jsx(`boxGeometry`,{args:[g,v*.36,.08]}),X.jsx(`meshBasicMaterial`,{color:`#47494d`})]}),X.jsxs(`mesh`,{position:[0,D,.14],children:[X.jsx(`boxGeometry`,{args:[b,y,.22]}),X.jsx(`meshBasicMaterial`,{color:`#1859b5`})]}),X.jsxs(`mesh`,{position:[0,D+y*.36,.255],children:[X.jsx(`boxGeometry`,{args:[b-v*.2,y*.22,.015]}),X.jsx(`meshBasicMaterial`,{color:`#5795e6`})]}),X.jsxs(`mesh`,{position:[-g/2+y*.38,D,.27],children:[X.jsx(`boxGeometry`,{args:[y*.24,y*.24,.025]}),X.jsx(`meshBasicMaterial`,{color:`#f0c431`})]}),X.jsxs(`mesh`,{position:[-g/2+y*.56,D,.29],children:[X.jsx(`boxGeometry`,{args:[y*.24,y*.24,.025]}),X.jsx(`meshBasicMaterial`,{color:`#42a5f5`})]}),X.jsxs(`mesh`,{position:[-g/2+y*.38,D+y*.2,.29],children:[X.jsx(`boxGeometry`,{args:[y*.24,y*.24,.025]}),X.jsx(`meshBasicMaterial`,{color:`#64c451`})]}),X.jsxs(`mesh`,{position:[-g/2+y*.56,D+y*.2,.31],children:[X.jsx(`boxGeometry`,{args:[y*.24,y*.24,.025]}),X.jsx(`meshBasicMaterial`,{color:`#e84b3c`})]}),X.jsxs(`mesh`,{position:[P+F/2,D,.28],children:[X.jsx(`planeGeometry`,{args:[F,y*.72]}),X.jsx(`meshBasicMaterial`,{map:p,transparent:!0,toneMapped:!1})]}),[x,w,C].map((e,t)=>X.jsxs(`mesh`,{position:[e,D,.27],children:[X.jsx(`boxGeometry`,{args:[Z,M,.1]}),X.jsx(`meshBasicMaterial`,{color:t===2?`#c33131`:`#9eb4d2`})]},e)),X.jsxs(`mesh`,{position:[x,D-M*.16,.33],children:[X.jsx(`boxGeometry`,{args:[Z*.34,M*.07,.02]}),X.jsx(`meshBasicMaterial`,{color:`#ffffff`})]}),[[-.13,0],[.13,0],[-.13,.26],[.13,.26]].map(([e,t],n)=>X.jsxs(`mesh`,{position:[w+e*Z,D+t*M-M*.13,.34],children:[X.jsx(`boxGeometry`,{args:[Z*.28,M*.07,.02]}),X.jsx(`meshBasicMaterial`,{color:`#ffffff`})]},n)),X.jsxs(`mesh`,{position:[C,D,.34],rotation:[0,0,Math.PI/4],children:[X.jsx(`boxGeometry`,{args:[Z*.5,M*.07,.02]}),X.jsx(`meshBasicMaterial`,{color:`#ffffff`})]}),X.jsxs(`mesh`,{position:[C,D,.34],rotation:[0,0,-Math.PI/4],children:[X.jsx(`boxGeometry`,{args:[Z*.5,M*.07,.02]}),X.jsx(`meshBasicMaterial`,{color:`#ffffff`})]})]})}var on=[`#168bff`,`#28d7cc`,`#31b875`,`#48c7ff`,`#75f0b0`];function sn({scene:e,texture:t,falloffScale:n}){let{camera:r}=N(),a=Y.useMemo(()=>{let e=new Float32Array(2880),t=new Float32Array(2880),n=new M(e,3);n.setUsage(Z);let r=new _;return r.setAttribute(`position`,n),r.setAttribute(`color`,new M(t,3)),r},[]),o=Y.useMemo(()=>Array.from({length:ct},()=>({angle:Math.random()*Math.PI*2,color:new v(on[Math.floor(Math.random()*on.length)]),distance:Math.random()*110,length:5+Math.random()*13,speed:28+Math.random()*30})),[]),s=Y.useMemo(()=>new x({color:`#ffffff`,side:2,transparent:!0,opacity:.92,depthWrite:!1,toneMapped:!1,vertexColors:!0}),[]),c=Y.useMemo(()=>{let e=new g(a,s);return e.frustumCulled=!1,e},[a,s]),l=Y.useMemo(()=>new i,[]);return Y.useEffect(()=>(e.add(c),()=>{e.remove(c),a.dispose(),s.dispose()}),[a,s,c,e]),O((e,i)=>{r.updateMatrixWorld();let s=a.attributes.position.array,c=r instanceof w?r:null,u=P.degToRad((c?.fov??90)/2),d=Math.tan(u)*(n+20)*.42*Math.max(1,$(t))*1.45;o.forEach((e,t)=>{e.distance-=e.speed*i,e.distance<-e.length&&(e.distance=lt+Math.random()*30);let n=1-P.clamp(e.distance/lt,0,1),o=Math.cos(e.angle),c=Math.sin(e.angle),u=.08+n*.14,S=e.length/2,p=e.distance-S,m=e.distance+S,N=-p,g=-m,_=t*18,v=a.attributes.color.array;for(let t=0;t<6;t+=1){let n=_+t*3;v[n]=e.color.r,v[n+1]=e.color.g,v[n+2]=e.color.b}[[d*o-c*u,d*c+o*u,N],[d*o+c*u,d*c-o*u,N],[d*o-c*u,d*c+o*u,g],[d*o-c*u,d*c+o*u,g],[d*o+c*u,d*c-o*u,N],[d*o+c*u,d*c-o*u,g]].forEach(([e,t,n],i)=>{l.set(e,t,n),r.localToWorld(l);let a=_+i*3;s[a]=l.x,s[a+1]=l.y,s[a+2]=l.z})}),a.attributes.position.needsUpdate=!0,a.attributes.color.needsUpdate=!0}),null}function cn({texture:e,particles:t,settings:n,eatPulse:r}){let i=Y.useRef(null),a=Y.useRef(!1),o=Y.useMemo(()=>new S,[]),s=Y.useMemo(()=>new p(1,1),[]),c=Y.useMemo(()=>new x({map:e,transparent:!0,depthWrite:!1,side:2,toneMapped:!1}),[e]),l=$(e);return O(({clock:e},s)=>{if(!i.current)return;let c=-n.falloffScale,u=n.falloffScale*.2,d=st+n.falloffScale;t.forEach((t,S)=>{t.z-=n.particleSpeed*t.speedScale*s,t.z<c&&(t.z=st+Math.random()*3,a.current&&(r.current=e.elapsedTime));let p=(st-t.z)/d,m=t.angle+t.branch*Math.PI/2+Math.PI/4+p*Math.PI*3+e.elapsedTime*.2,N=Math.max(.1,n.spiralSize+t.radiusOffset*n.spiralWidth),g=P.smoothstep(t.z,c,c+u),_=t.size*g,v=1+(1-p)*2.5;o.position.set(Math.cos(m)*N,Math.sin(m)*N,t.z),o.rotation.set(0,0,t.rotation+e.elapsedTime*.25),o.scale.set(_*v*l,_*v,1),o.updateMatrix(),i.current.setMatrixAt(S,o.matrix)}),a.current=!0,i.current.instanceMatrix.needsUpdate=!0}),X.jsx(`instancedMesh`,{ref:i,args:[s,c,t.length],frustumCulled:!1})}function ln({texture:e,bsodTexture:t,recycleTexture:n,criticalTexture:r,eyeVerticalPosition:a,mouthVerticalPosition:s,eatPulse:c,eatScaleStrength:l,eatFaceScaleMultiplier:S,falloffScale:m,speedLineScene:_}){let{camera:y,gl:h,scene:f,size:k}=N(),T=Y.useMemo(()=>new i,[]),D=Y.useMemo(()=>new i,[]),Z=Y.useMemo(()=>new E,[]),M=Y.useMemo(()=>new E,[]),A=Y.useMemo(()=>new ee,[]),C=Y.useRef({nextChange:2.5+Math.random()*2.5,remaining:0,visible:!1}),w=Y.useMemo(()=>{let e=new o;return e.background=new v(`#000000`),e},[]),P=Y.useMemo(()=>new j({uniforms:{uResolution:{value:new u(1,1)},uTime:{value:0}},vertexShader:`
                    varying vec2 vUv;
                    void main() {
                        vUv = uv;
                        gl_Position = vec4(position.xy, 1.0, 1.0);
                    }
                `,fragmentShader:`
                    uniform vec2 uResolution;
                    uniform float uTime;
                    varying vec2 vUv;

                    void main() {
                        vec2 point = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
                        float radius = length(point);
                        float angle = atan(point.y, point.x);
                        float depth = 1.6 / (radius + 0.075);

                        float ringPhase = abs(fract(depth * 0.42 + uTime * 0.22) - 0.5);
                        float ring = 1.0 - smoothstep(0.012, 0.055, ringPhase);
                        float ribWave = cos(angle * 8.0 + depth * 0.18);
                        float ribs = smoothstep(0.91, 0.99, ribWave);
                        float panelWave = cos(angle * 4.0 - depth * 0.055);
                        float panels = 0.5 + 0.5 * panelWave;
                        float attenuation = 1.0 / (1.0 + depth * 0.045);
                        float wallLight = 0.25 + 0.25 * panels + ring * 0.24 + ribs * 0.18;

                        vec3 deepBlue = vec3(0.006, 0.014, 0.038);
                        vec3 cavernBlue = vec3(0.024, 0.068, 0.15);
                        vec3 color = mix(deepBlue, cavernBlue, attenuation * wallLight);
                        color += vec3(0.018, 0.052, 0.13) * (ring * 0.85 + ribs * 0.45);
                        color *= 0.72 + 0.28 * smoothstep(0.0, 0.7, radius);

                        gl_FragColor = vec4(sqrt(clamp(color, 0.0, 1.0)), 1.0);
                    }
                `,depthTest:!1,depthWrite:!1,toneMapped:!1}),[]),F=Y.useMemo(()=>{let e=new g(new p(2,2),P);return e.renderOrder=-200,e.frustumCulled=!1,e},[P]),I=Y.useMemo(()=>{let t=new g(new p(1,1),new x({map:e,depthTest:!1,depthWrite:!1,toneMapped:!1}));return t.renderOrder=-100,t.frustumCulled=!1,t},[e]),L=Y.useMemo(()=>{let e=new b,t=t=>{let n=new g(new p(1,1),new x({map:t,transparent:!0,depthWrite:!1,toneMapped:!1}));return n.renderOrder=-99,e.add(n),n};return{group:e,leftEye:t(n),rightEye:t(n),mouth:t(r)}},[r,n]),R=Y.useMemo(()=>{let e=new g(new p(1,1),new x({colorWrite:!1,depthTest:!0,depthWrite:!0,side:2}));return e.renderOrder=-100,e.frustumCulled=!1,e},[]),z=Y.useMemo(()=>new et(h),[h]),B=Y.useMemo(()=>new et(h),[h]),V=Y.useMemo(()=>new se(new u(1,1),1.2,.8,.12),[]),H=Y.useMemo(()=>{let e=new j({uniforms:{tBloom:{value:null}},vertexShader:`
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position.xy, 0.0, 1.0);
                }
            `,fragmentShader:`
                uniform sampler2D tBloom;
                varying vec2 vUv;
                void main() {
                    vec3 glow = texture2D(tBloom, vUv).rgb;
                    float alpha = max(max(glow.r, glow.g), glow.b);
                    gl_FragColor = vec4(glow, alpha);
                }
            `,transparent:!0,blending:2,depthTest:!1,depthWrite:!1,toneMapped:!1}),t=new o;return t.add(new g(new p(2,2),e)),{scene:t,camera:new d(-1,1,1,-1,0,1),material:e}},[]);return Y.useEffect(()=>{w.add(F),w.add(I),w.add(L.group),_.add(R);let e=new nt(w,y),t=new re,n=new nt(_,y);return z.addPass(e),z.addPass(t),B.addPass(n),B.addPass(V),B.renderToScreen=!1,z.setPixelRatio(h.getPixelRatio()),B.setPixelRatio(h.getPixelRatio()),()=>{w.remove(F),w.remove(I),w.remove(L.group),_.remove(R),z.removePass(e),z.removePass(t),B.removePass(n),B.removePass(V),t.material.dispose(),t.uniforms.tDisp.value.dispose(),t.fsQuad.dispose(),z.dispose(),V.dispose(),B.dispose(),I.geometry.dispose(),I.material.dispose(),F.geometry.dispose(),P.dispose(),[L.leftEye,L.rightEye,L.mouth].forEach(e=>{e.geometry.dispose(),e.material.dispose()}),R.geometry.dispose(),R.material.dispose(),H.scene.children.forEach(e=>{e instanceof g&&e.geometry.dispose()}),H.material.dispose()}},[w,I,R,V,y,z,L,h,H,B,_,P,F]),Y.useEffect(()=>{z.setSize(k.width,k.height),B.setSize(k.width,k.height),P.uniforms.uResolution.value.set(k.width,k.height)},[z,k.height,k.width,B,P]),O(({clock:i},o)=>{let u=h.autoClear;h.autoClear=!1;try{P.uniforms.uTime.value=i.elapsedTime;let u=nn(i.elapsedTime,c.current,l),d=C.current;i.elapsedTime>=d.nextChange&&(d.remaining===0?(d.remaining=2+Math.floor(Math.random()*4),d.visible=!0,d.nextChange=i.elapsedTime+.08+Math.random()*.12):d.visible?(d.visible=!1,--d.remaining,d.nextChange=d.remaining>0?i.elapsedTime+.1+Math.random()*.18:i.elapsedTime+2.5+Math.random()*2.5):(d.visible=!0,d.nextChange=i.elapsedTime+.08+Math.random()*.12));let p=I.material,N=d.visible?t:e;p.map!==N&&(p.map=N),L.group.visible=!d.visible;let g=en(y,e,m,k.width,k.height),_=Math.sin(i.elapsedTime*.7)*.45,v=rn(i.elapsedTime);y.getWorldDirection(T),D.set(0,1,0).applyQuaternion(y.quaternion),tn(i.elapsedTime,y.quaternion,A,M,Z,u),I.position.copy(y.position).addScaledVector(T,g.depth+v).addScaledVector(D,_+u.bob),I.quaternion.copy(Z),I.scale.set(g.width*(1+u.scale),g.height*(1+u.scale),1),I.updateMatrixWorld(),L.group.position.copy(I.position),L.group.quaternion.copy(Z),L.group.scale.setScalar(1+u.scale*S),L.leftEye.position.set(-g.width*.23,g.height*a,.02),L.rightEye.position.set(g.width*.23,g.height*a,.02);let b=g.width*.17;L.leftEye.scale.set(b,b/$(n),1),L.rightEye.scale.copy(L.leftEye.scale),L.mouth.position.set(0,g.height*s,.02);let j=g.width*.23;L.mouth.scale.set(j,j/$(r),1),L.group.updateMatrixWorld(),R.position.copy(y.position).addScaledVector(T,g.depth-.12+v).addScaledVector(D,_+u.bob+g.titleHeight/2),R.quaternion.copy(Z),R.scale.set(g.frameWidth*(1+u.scale),g.frameHeight*(1+u.scale),1),R.updateMatrixWorld(),h.clear(),z.render(o),B.render(o),H.material.uniforms.tBloom.value=B.readBuffer.texture,h.clearDepth(),h.render(H.scene,H.camera),h.clearDepth(),h.render(f,y)}finally{h.autoClear=u}},1),null}var un=()=>{let{camera:e,scene:t}=N(),n=Y.useRef(-1/0),r=Y.useMemo(()=>{let e=new o;return e.background=new v(`#000000`),e},[]),[i,a]=Y.useState({spiralSize:1.8,spiralWidth:.2,falloffScale:18,particleSpeed:5,particleAmount:600,eyeVerticalPosition:.3,mouthVerticalPosition:0,eatScaleStrength:.14,eatFaceScaleMultiplier:1.7}),c=f(s,[...Q,at,ot]),[l,u]=f(s,[Q[rt],Q[it]]),d=Y.useMemo(()=>c.slice(0,Q.length),[c]),S=c[Q.length],p=c[Q.length+1],m=Y.useMemo(()=>dt(i.particleAmount,d.length,[rt]),[d.length,i.particleAmount]);return Y.useEffect(()=>{[...c,l,u].forEach(e=>{e.colorSpace=k,e.needsUpdate=!0})},[l,u,c]),Y.useEffect(()=>{let n=e.position.clone(),r=e.quaternion.clone(),i=t.background,a=e instanceof w?e:null,o=a?.fov,s=a?.near,c=a?.far;return e.position.set(0,0,0),e.lookAt(0,0,-1),t.background=null,a&&(a.fov=100,a.near=.1,a.far=160,a.updateProjectionMatrix()),()=>{e.position.copy(n),e.quaternion.copy(r),t.background=i,a&&o!==void 0&&s!==void 0&&c!==void 0&&(a.fov=o,a.near=s,a.far=c,a.updateProjectionMatrix())}},[e]),Y.useEffect(()=>{let e=new F;e.hide();let t={...i};e.add(t,`spiralSize`,1,12,.1).name(`Spiral size`).onChange(e=>{a(t=>({...t,spiralSize:e}))}),e.add(t,`spiralWidth`,.1,6,.1).name(`Spiral width`).onChange(e=>{a(t=>({...t,spiralWidth:e}))}),e.add(t,`falloffScale`,12,70,1).name(`Falloff scale`).onChange(e=>{a(t=>({...t,falloffScale:e}))}),e.add(t,`particleSpeed`,.5,24,.5).name(`Particle speed`).onChange(e=>{a(t=>({...t,particleSpeed:e}))}),e.add(t,`particleAmount`,40,600,10).name(`Particle amount`).onChange(e=>{a(t=>({...t,particleAmount:e}))}),e.add(t,`eyeVerticalPosition`,-.2,.45,.01).name(`Eye vertical position`).onChange(e=>{a(t=>({...t,eyeVerticalPosition:e}))}),e.add(t,`mouthVerticalPosition`,-.45,.15,.01).name(`Mouth vertical position`).onChange(e=>{a(t=>({...t,mouthVerticalPosition:e}))}),e.add(t,`eatScaleStrength`,0,.5,.01).name(`Eat scale strength`).onChange(e=>{a(t=>({...t,eatScaleStrength:e}))}),e.add(t,`eatFaceScaleMultiplier`,0,4,.1).name(`Face scale multiplier`).onChange(e=>{a(t=>({...t,eatFaceScaleMultiplier:e}))});let n=t=>{t.key.toLowerCase()===`h`&&(e.domElement.style.display=e.domElement.style.display===`none`?``:`none`)};return window.addEventListener(`keydown`,n),()=>{window.removeEventListener(`keydown`,n),e.destroy()}},[]),X.jsxs(X.Fragment,{children:[X.jsx(sn,{scene:r,texture:S,falloffScale:i.falloffScale}),m.map((e,t)=>e.length>0?X.jsx(cn,{texture:d[t],particles:e,settings:i,eatPulse:n},Q[t]):null),X.jsx(an,{texture:S,falloffScale:i.falloffScale,eatPulse:n,eatScaleStrength:i.eatScaleStrength}),X.jsx(ln,{texture:S,bsodTexture:p,recycleTexture:u,criticalTexture:l,eyeVerticalPosition:i.eyeVerticalPosition,mouthVerticalPosition:i.mouthVerticalPosition,eatPulse:n,eatScaleStrength:i.eatScaleStrength,eatFaceScaleMultiplier:i.eatFaceScaleMultiplier,falloffScale:i.falloffScale,speedLineScene:r}),X.jsx(I,{prompt:`Y2K.`,hint:``})]})};export{un as default};