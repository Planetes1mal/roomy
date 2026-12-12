export interface RippleRenderer {
    advance(milliseconds: number): void;
    webgl: {
        resize(): void;
        pulse(event: PointerEvent): void;
        dispose(): void;
    } | null;
}

const vertexShader = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

const fragmentShader = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec2 screen;
uniform float seconds;
uniform float softness;
uniform float offset;
uniform vec4 cover;
uniform vec2 source;
uniform float elapsed;
out vec4 colour;
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float curve(vec2 p,float t) {
  float a=1.,w=4.53,signum=-1.;
  vec2 direction=vec2(.998,.064);
  vec3 bend=vec3(0.);
  for(int i=0;i<12;i++) {
    float phase=dot(p,direction)*w+float(i*i)*1.366+t*signum*sqrt(w);
    bend+=a*sin(phase)*vec3(direction.x*direction.x,direction.y*direction.y,direction.x*direction.y);
    direction=mat2(-.628,.778,-.778,-.628)*direction;
    w*=1.105;
    a*=.966;
    signum*=-1.;
  }
  bend*=.502;
  float jacobian=(1.+bend.x)*(1.+bend.y)-bend.z*bend.z;
  return abs(jacobian);
}
void main() {
  vec2 px=gl_FragCoord.xy*screen/size;
  if(all(greaterThan(px,cover.xy)) && all(lessThan(px,cover.zw))){colour=vec4(0.);return;}
  float t=seconds*.137+offset;
  vec2 p=px/143.;
  p.x+=.090*sin(1.85*p.y+.23*t)+.043*sin(3.85*p.y+1.67*p.x-t);
  p.y+=.082*cos(1.66*p.x-t)+.036*cos(4.19*p.y+.99*p.x+.77*t);
  vec2 r=(px-source)/143.;
  float dist=length(r);
  float travel=dist-elapsed*1.08;
  float wake=sin(travel*12.)*exp(-9.*travel*travel)*exp(-elapsed*1.86);
  p+=.046*wake*r/max(dist,.05);
  float c=curve(p,t);
  float line=exp(-c*7.)*.32+exp(-c*2.6)*.24+exp(-c*1.2)*.27;
  float slow=.5+.5*sin(p.x*1.2+sin(1.88*p.y+t*.55)-.36*t);
  float rays=.5+.5*sin(p.x*3.2+p.y*1.15+sin(p.y*3.62+.75*t)+.7*t);
  float c1=.5+.5*sin(p.x*2.45+sin(p.y-.23*t)+.7);
  float alpha=clamp(.021+.061*slow+.07*rays+line*(.5+.37*c1)+wake*.11,0.,.86);
  float tint=hash(gl_FragCoord.xy)*.009;
  colour=vec4(vec3(.988,.998,1.)*(alpha+tint),alpha+tint);
  colour*=softness;
}`;

function waterProgram(gl: WebGL2RenderingContext) {
    const program = gl.createProgram();
    const compile = (type: number, source: string) => {
        const shader = gl.createShader(type);
        if (!shader) throw new Error('Cannot create the ripple shader');
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    };
    compile(gl.VERTEX_SHADER, vertexShader);
    compile(gl.FRAGMENT_SHADER, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const error = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(error || 'Cannot link the ripple program');
    }
    gl.useProgram(program);
    return program;
}

export function createRippleRenderer(canvas: HTMLCanvasElement, panel: HTMLElement | null): RippleRenderer | null {
    const gl = canvas.getContext('webgl2', {
        alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power'
    });
    if (!gl) return fallback(canvas);

    const program = waterProgram(gl);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const size = uniform('size');
    const screen = uniform('screen');
    const cover = uniform('cover');
    const clock = uniform('seconds');
    const source = uniform('source');
    const elapsed = uniform('elapsed');
    const stage = panel instanceof HTMLIFrameElement;
    gl.uniform1f(uniform('softness'), stage ? 0.88 : 0.83);
    gl.uniform1f(uniform('offset'), stage ? 3.57 : 0);

    let seconds = 9.48;
    let pulseStart = -10;
    const paint = () => {
        gl.uniform1f(clock, seconds);
        gl.uniform1f(elapsed, seconds - pulseStart);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const resize = () => {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const ratio = Math.min(devicePixelRatio, 1.8);
        const pixelsX = Math.max(1, Math.round(width * ratio));
        const pixelsY = Math.max(1, Math.round(height * ratio));
        if (canvas.width !== pixelsX) canvas.width = pixelsX;
        if (canvas.height !== pixelsY) canvas.height = pixelsY;
        gl.viewport(0, 0, pixelsX, pixelsY);
        gl.uniform2f(size, pixelsX, pixelsY);
        gl.uniform2f(screen, width, height);
        if (panel && panel.offsetParent === canvas.parentElement) {
            const style = getComputedStyle(panel);
            const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius];
            const inset = Math.ceil(Math.max(...radii.map(parseFloat))) + 1;
            const left = panel.offsetLeft;
            const top = height - panel.offsetTop;
            gl.uniform4f(cover, left + inset, top - panel.offsetHeight + inset, left + panel.offsetWidth - inset, top - inset);
        } else {
            gl.uniform4f(cover, 0, 0, 0, 0);
        }
        paint();
    };
    const pulse = (event: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        const widthControl = !stage && event.target instanceof Element && event.target.closest('[data-control="width"]');
        gl.uniform2f(source, event.clientX - rect.left, widthControl ? 12 : rect.bottom - event.clientY);
        pulseStart = seconds;
    };
    const dispose = () => {
        gl.useProgram(null);
        gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    return {
        advance(milliseconds) {
            seconds += Math.min(milliseconds, 65) / 1000;
            paint();
        },
        webgl: { resize, pulse, dispose }
    };
}

const W = 160;
const H = 96;

function drawFallback(context: CanvasRenderingContext2D, image: ImageData, time: number) {
    const data = image.data;
    for (let y = 0; y < H; y++) {
        const v = y / 14;
        for (let x = 0; x < W; x++) {
            const u = x / 14;
            const wu = u + Math.sin(v * 0.9 + time * 0.7) * 1.3 + Math.sin(v * 2.3 - time * 0.4) * 0.35;
            const wv = v + Math.sin(u * 0.8 - time * 0.6) * 1.3 + Math.sin(u * 2.1 + time * 0.5) * 0.35;
            const a = Math.sin(wu * 1.9 + time * 0.5);
            const b = Math.sin(wv * 2.1 - time * 0.45);
            const c = Math.sin((wu - wv) * 1.3 + time * 0.3);
            const light = Math.exp(-11 * a * a) * 0.9 + Math.exp(-11 * b * b) * 0.9 + Math.exp(-14 * c * c) * 0.6;
            const i = (y * W + x) * 4;
            data[i] = 255;
            data[i + 1] = 255;
            data[i + 2] = 255;
            data[i + 3] = Math.min(255, light * 105);
        }
    }
    context.putImageData(image, 0, 0);
}

function fallback(canvas: HTMLCanvasElement): RippleRenderer | null {
    const context = canvas.getContext('2d');
    if (!context) return null;
    canvas.width = W;
    canvas.height = H;
    const image = context.createImageData(W, H);
    let clock = 0;
    let pending = 0;
    drawFallback(context, image, clock);
    return {
        advance(milliseconds) {
            pending += milliseconds;
            if (pending < 33) return;
            clock += Math.min(pending, 100);
            pending = 0;
            drawFallback(context, image, clock / 2600);
        },
        webgl: null
    };
}
