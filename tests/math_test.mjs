// Developer test for arithmetic precedence, functions, safety and unit conversions.
import assert from "node:assert/strict";
import { evaluateMath,convertUnit } from "../tools/math-engine.js";
const near=(actual,expected,tolerance=1e-10)=>assert.ok(Math.abs(actual-expected)<=tolerance,actual+" != "+expected);
near(evaluateMath("2+3*4"),14);near(evaluateMath("-2^2"),-4);near(evaluateMath("2^3^2"),512);
near(evaluateMath("sin(30)+sqrt(16)"),4.5);near(evaluateMath("sin(pi/2)",{degrees:false}),1);
near(evaluateMath("2(3+4)+3!"),20);near(evaluateMath("x^2",{x:3}),9);
assert.equal(evaluateMath("1e-20"),1e-20);assert.throws(()=>evaluateMath("alert(1)"));assert.throws(()=>evaluateMath("1/0"));
near(convertUnit("Length",1000,"mm","m"),1);near(convertUnit("Pressure",1,"MPa","N/mm²"),1);
near(convertUnit("Temperature",0,"°C","°F"),32);near(convertUnit("Temperature",212,"°F","°C"),100);
console.log("PASS: scientific parser, functions, precedence, invalid expressions, SI and temperature conversions.");
