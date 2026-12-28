// Single scattering in a horizontally stratified atmosphere. The three
// extinction coefficients are for red, green and blue at sea level (/m).
// Use optical air mass instead of 1 / cos(zenith) at the horizon.
export const airLight=/* glsl */`
float airMass(float elevation) {
  float z=degrees(acos(clamp(elevation,0.,1.)));
  return 1./(max(elevation,0.)+.50572*pow(96.07995-z,-1.6364));
}
vec3 clearAtmosphere(vec3 direction,vec3 sun) {
  const vec3 opticalDepth=vec3(5.80,13.55,33.10)*.008;
  float alignment=clamp(dot(direction,sun),-1.,1.);
  float phase=.75*(1.+alignment*alignment);
  float viewLength=airMass(direction.y);
  vec3 sunlight=exp(-opticalDepth*airMass(sun.y)*.58);
  vec3 scatter=1.-exp(-opticalDepth*viewLength);
  // Forward aerosol lobe and molecular single scattering share the
  // attenuation of the incident beam, with a small diffuse sky term.
  const float g=.77;
  float forward=(1.-g*g)/pow(1.+g*g-2.*g*alignment,1.5);
  vec3 radiance=phase*scatter*(sunlight*1.42+vec3(.035,.076,.19));
  radiance+=.055*forward*sunlight*(1.-exp(-.21*viewLength));
  return radiance;
}
`
