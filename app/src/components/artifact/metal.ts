import { sculpture } from "./sculpture";

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
uniform vec3 turn;
uniform vec2 scale;
out vec3 surface;
out vec3 direction;
void main(){
  vec3 c=cos(turn),s=sin(turn);
  mat3 x=mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);
  mat3 y=mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y);
  mat3 z=mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.);
  mat3 rotation=z*y*x;
  surface=rotation*position;
  direction=rotation*normal;
  gl_Position=vec4(surface.xy*scale,-surface.z/480.,1.-surface.z/1150.);
}`;

// A dark horizon, broad overhead softbox and rose bounce light reflected in polished metal.
const fragment = `#version 300 es
precision highp float;
in vec3 surface;
in vec3 direction;
out vec4 color;
float band(float x,float w,float softness){
  return 1.-smoothstep(w,w+softness,abs(x));
}
void main(){
  vec3 N=normalize(direction);
  vec3 V=normalize(vec3(0.,0.,1150.)-surface);
  vec3 R=reflect(-V,N);
  vec3 env=normalize(R+surface*0.0019);
  float edge=1.-max(0.,dot(N,V));
  float h=env.y-.13*env.x;
  float side=env.x+.22*env.y;
  float top=smoothstep(-.06,.55,h);
  float grazing=pow(edge,2.8);
  vec3 ivory=vec3(0.91,0.89,0.86);
  vec3 rose=vec3(1.,.60,.60);
  vec3 col=ivory*(.28+.29*top+.12*N.y-.05*N.x);
  col+=vec3(.19,.17,.19)*smoothstep(.2,.91,env.z);
  col+=ivory*.29*band(h-.52,.22,.19);
  col-=vec3(.24,.22,.21)*band(h+.22,.07,.15);
  col+=vec3(.21,.19,.19)*band(h+.66,.13,.2);
  col+=rose*(.29*band(h+.86,.19,.19)+.24*max(0.,-N.y));
  col+=vec3(.27,.09,.08)*(1.-smoothstep(-.95,.03,env.z));
  col+=.30*ivory*band(side+.77,.075,.14);
  col+=.34*ivory*band(h-.37,.028,.025);
  col+=.65*ivory*band(side-.75,.027,.035)*band(h,.38,.28);
  col+=.6*ivory*band(env.z-.28,.018,.025)*smoothstep(.0,.37,h);
  col+=.57*rose*band(env.z+.47,.035,.06)*(1.-top);
  col+=.45*ivory*grazing;
  col=mix(col,vec3(1.,.73,.72),grazing*.49*(1.-top));
  color=vec4(col,1.);
}`;

export function metal(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!gl) return;
  function compile(context: WebGL2RenderingContext, source: string, type: number) {
    const shader = context.createShader(type);
    if (!shader) return;
    context.shaderSource(shader, source);
    context.compileShader(shader);
    return shader;
  }
  const program = gl.createProgram();
  const vs = compile(gl, vertex, gl.VERTEX_SHADER);
  const fs = compile(gl, fragment, gl.FRAGMENT_SHADER);
  if (!program || !vs || !fs) return;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const { vertices, indices } = sculpture();
  const points = gl.createBuffer();
  const faces = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  const rotation = gl.getUniformLocation(program, "turn");
  const scale = gl.getUniformLocation(program, "scale");
  gl.enable(gl.DEPTH_TEST);
  return {
    draw(pitch: number, yaw: number, roll: number) {
      const { width, height } = canvas;
      const size = Math.min(width / 228, height / 193);
      gl.viewport(0, 0, width, height);
      gl.uniform3f(rotation, pitch, yaw, roll);
      gl.uniform2f(scale, size / width, size / height);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    },
    dispose() {
      gl.deleteBuffer(points);
      gl.deleteBuffer(faces);
      gl.deleteProgram(program);
    },
  };
}
