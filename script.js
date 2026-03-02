(function () {
  "use strict";

  const canvas = document.getElementById("plane");
  const ctx = canvas ? canvas.getContext("2d") : null;

  if (!canvas || !ctx) {
    return;
  }

  const CSS_PX_PER_MM = 96 / 25.4;
  const PLOT_X_EPSILON = 1e-9;
  const MAX_FUNCTION_SAMPLES = 100000;
  const DEFAULT_PLOT_STEP = 1;
  const DEFAULT_PLOT_EXPRESSION = "x";
  const HOT_HUE_DEG = 0;
  const COLD_HUE_DEG = 180;
  const DOT_SATURATION_PERCENT = 100;
  const DOT_BASE_LIGHTNESS_PERCENT = 50;
  const DOT_ALT_LIGHTNESS_DELTA_PERCENT = 12;
  const PLOT_PRESET_GROUPS = [
    {
      label: "Intro: Core Arithmetic Operators",
      items: [
        { label: "Addition (+)", expression: "x + 4" },
        { label: "Subtraction (-)", expression: "x - 4" },
        { label: "Multiplication (*)", expression: "x * 2" },
        { label: "Division (/)", expression: "x / 2" },
        { label: "Remainder (%)", expression: "x % 6" },
        { label: "Ternary (?:)", expression: "x < 0 ? -3 : 3" },
        {
          label: "Constant PI (upper arc)",
          expression: "sqrt(PI*PI - x*x)",
          step: 0.05,
        },
        {
          label: "Constant E (lower arc)",
          expression: "-sqrt(E*E - x*x)",
          step: 0.05,
        },
      ],
    },
    {
      label: "Intro: Math Functions",
      items: [
        { label: "abs", expression: "abs(x)" },
        { label: "acos", expression: "acos(x / 10)" },
        { label: "acosh", expression: "acosh(x)" },
        { label: "asin", expression: "asin(x / 10)" },
        { label: "asinh", expression: "asinh(x)" },
        { label: "atan", expression: "atan(x)" },
        { label: "atan2", expression: "atan2(x, 1)" },
        { label: "atanh", expression: "atanh(x / 10)" },
        { label: "cbrt", expression: "cbrt(x)" },
        { label: "ceil", expression: "ceil(x)" },
        { label: "cos", expression: "cos(x)" },
        { label: "cosh", expression: "cosh(x / 4)" },
        { label: "exp", expression: "exp(x / 4)" },
        { label: "floor", expression: "floor(x)" },
        { label: "log", expression: "log(x)" },
        { label: "log10", expression: "log10(x)" },
        { label: "max", expression: "max(x, 0)" },
        { label: "min", expression: "min(x, 0)" },
        { label: "pow", expression: "pow(x, 2)" },
        { label: "round", expression: "round(x)" },
        { label: "sign", expression: "sign(x)" },
        { label: "sin", expression: "sin(x)" },
        { label: "sinh", expression: "sinh(x / 4)" },
        { label: "sqrt", expression: "sqrt(x)" },
        { label: "tan", expression: "tan(x / 4)" },
        { label: "tanh", expression: "tanh(x)" },
        { label: "trunc", expression: "trunc(x)" },
      ],
    },
    {
      label: "Fun: Wavey / Organic",
      items: [
        { label: "Wave 1", expression: "sin(x) * 6" },
        {
          label: "Wave 2",
          expression: "sin(x) + sin(3*x)/3 + sin(5*x)/5",
        },
        { label: "Wave 3", expression: "sin(x*x/6) * 5" },
        { label: "Wave 4", expression: "sin(4*x) / (abs(x) + 1) * 10" },
        { label: "Wave 5", expression: "sin(x) * cos(3*x) * 6" },
      ],
    },
    {
      label: "Fun: Sharp / Geometric",
      items: [
        { label: "Sharp 1", expression: "abs(x)" },
        { label: "Sharp 2", expression: "abs((x % 8) - 4) - 2" },
        { label: "Sharp 3", expression: "sign(sin(3*x)) * 4" },
        { label: "Sharp 4", expression: "round(sin(2*x) * 4)" },
        { label: "Sharp 5", expression: "((x % 6) - 3)" },
      ],
    },
    {
      label: "Fun: Curves With Character",
      items: [
        { label: "Curve 1", expression: "x*x/12" },
        { label: "Curve 2", expression: "x*x*x/80" },
        {
          label: "Curve 3",
          expression: "sqrt(abs(x)) * (x >= 0 ? 1 : -1) * 4",
        },
        { label: "Curve 4", expression: "exp(-x*x/40) * 12" },
        { label: "Curve 5", expression: "8 / (1 + exp(-x)) - 4" },
      ],
    },
    {
      label: "Fun: Spicy / Discontinuities",
      items: [
        { label: "Spicy 1", expression: "tan(x/3)" },
        { label: "Spicy 2", expression: "x === 0 ? 10 : sin(8*x)/x" },
        { label: "Spicy 3", expression: "x === 0 ? 0 : cos(6/x) * 5" },
        { label: "Spicy 4", expression: "sin(x) / (cos(x) + 1.2) * 3" },
      ],
    },
    {
      label: "Fun: Pattern-y / Weird",
      items: [
        { label: "Pattern 1", expression: "sin(x) * (1 + 0.5*sin(10*x)) * 5" },
        { label: "Pattern 2", expression: "sin(x*x) * cos(x/2) * 5" },
        { label: "Pattern 3", expression: "abs(sin(x*2)) * 8 - 4" },
        {
          label: "Pattern 4",
          expression: "(sin(x) + sin(2.7*x) + sin(5.3*x)) * 2",
        },
      ],
    },
  ];

  function canonicalizeExpression(expression) {
    if (typeof expression !== "string") {
      return "";
    }

    return expression.replace(/\s+/g, " ").trim();
  }

  const PRESET_BY_CANONICAL_EXPRESSION = (function buildPresetMap() {
    const map = new Map();

    for (const group of PLOT_PRESET_GROUPS) {
      for (const item of group.items) {
        const key = canonicalizeExpression(item.expression);
        if (!map.has(key)) {
          map.set(key, item.expression);
        }
      }
    }

    return map;
  })();

  function createPlotFunctionFromExpression(expression) {
    if (typeof expression !== "string") {
      return null;
    }

    const trimmedExpression = expression.trim();
    if (!trimmedExpression) {
      return null;
    }

    let compiledFunction;
    try {
      compiledFunction = new Function(
        "x",
        `const { abs, acos, acosh, asin, asinh, atan, atan2, atanh, cbrt, ceil, cos, cosh, exp, floor, log, log10, max, min, pow, round, sign, sin, sinh, sqrt, tan, tanh, trunc, PI, E } = Math;
         return (${trimmedExpression});`,
      );
    } catch {
      return null;
    }

    try {
      compiledFunction(0);
    } catch {
      return null;
    }

    return function plotFromExpression(x) {
      return compiledFunction(x);
    };
  }

  const state = {
    pixelsPerUnit: 40,
    width: 0,
    height: 0,
    originX: 0,
    originY: 0,
    points: [],
    plotStep: DEFAULT_PLOT_STEP,
    plotExpression: DEFAULT_PLOT_EXPRESSION,
    plotFunction: createPlotFunctionFromExpression(DEFAULT_PLOT_EXPRESSION),
  };

  function readCssVar(name, fallback) {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    return value || fallback;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function getFunctionDotColor(sampleX, range, drawnIndex) {
    const edgeDistance = Math.max(
      Math.abs(range.minX),
      Math.abs(range.maxX),
      PLOT_X_EPSILON,
    );
    const distanceFromZero = Math.abs(sampleX);
    const gradientT = clamp(distanceFromZero / edgeDistance, 0, 1);
    const hue = HOT_HUE_DEG + (COLD_HUE_DEG - HOT_HUE_DEG) * gradientT;
    const isAlternate = drawnIndex % 2 === 1;
    let lightness = DOT_BASE_LIGHTNESS_PERCENT;

    // Alternate lightness to make immediate neighbors easier to distinguish.
    if (
      Math.abs(sampleX) >= PLOT_X_EPSILON &&
      gradientT <= 1 - PLOT_X_EPSILON
    ) {
      lightness += isAlternate
        ? DOT_ALT_LIGHTNESS_DELTA_PERCENT
        : -DOT_ALT_LIGHTNESS_DELTA_PERCENT;
    }

    return `hsl(${hue}, ${DOT_SATURATION_PERCENT}%, ${lightness}%)`;
  }

  function worldToScreen(x, y) {
    return {
      x: state.originX + x * state.pixelsPerUnit,
      y: state.originY - y * state.pixelsPerUnit,
    };
  }

  function screenToWorld(px, py) {
    return {
      x: (px - state.originX) / state.pixelsPerUnit,
      y: (state.originY - py) / state.pixelsPerUnit,
    };
  }

  function drawAxes() {
    ctx.save();
    ctx.strokeStyle = readCssVar("--axis-color", "#1f2937");
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, state.originY);
    ctx.lineTo(state.width, state.originY);
    ctx.moveTo(state.originX, 0);
    ctx.lineTo(state.originX, state.height);
    ctx.stroke();
    ctx.restore();
  }

  function getVisibleRanges() {
    const leftWorld = screenToWorld(0, 0).x;
    const rightWorld = screenToWorld(state.width, 0).x;
    const topWorld = screenToWorld(0, 0).y;
    const bottomWorld = screenToWorld(0, state.height).y;

    return {
      minX: Math.ceil(leftWorld),
      maxX: Math.floor(rightWorld),
      minY: Math.ceil(bottomWorld),
      maxY: Math.floor(topWorld),
    };
  }

  function drawXAxisTicksAndLabels(range) {
    const tickHalf = 4;
    const axisLabelOffset = 16;

    ctx.save();
    ctx.strokeStyle = readCssVar("--tick-color", "#4b5563");
    ctx.fillStyle = readCssVar("--label-color", "#111827");
    ctx.lineWidth = 1;
    ctx.font = '12px "Segoe UI", Tahoma, sans-serif';
    ctx.textBaseline = "top";

    for (let x = range.minX; x <= range.maxX; x += 1) {
      const point = worldToScreen(x, 0);

      ctx.beginPath();
      ctx.moveTo(point.x, state.originY - tickHalf);
      ctx.lineTo(point.x, state.originY + tickHalf);
      ctx.stroke();

      if (x === 0) {
        continue;
      }

      if (point.x < 20) {
        ctx.textAlign = "left";
      } else if (point.x > state.width - 20) {
        ctx.textAlign = "right";
      } else {
        ctx.textAlign = "center";
      }

      ctx.fillText(String(x), point.x, state.originY + axisLabelOffset);
    }

    ctx.restore();
  }

  function drawYAxisTicksAndLabels(range) {
    const tickHalf = 4;
    const axisLabelOffset = 10;

    ctx.save();
    ctx.strokeStyle = readCssVar("--tick-color", "#4b5563");
    ctx.fillStyle = readCssVar("--label-color", "#111827");
    ctx.lineWidth = 1;
    ctx.font = '12px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let y = range.minY; y <= range.maxY; y += 1) {
      const point = worldToScreen(0, y);

      ctx.beginPath();
      ctx.moveTo(state.originX - tickHalf, point.y);
      ctx.lineTo(state.originX + tickHalf, point.y);
      ctx.stroke();

      if (y === 0) {
        continue;
      }

      ctx.fillText(String(y), state.originX - axisLabelOffset, point.y);
    }

    ctx.restore();
  }

  function drawOriginLabel() {
    ctx.save();
    ctx.fillStyle = readCssVar("--label-color", "#111827");
    ctx.font = '12px "Segoe UI", Tahoma, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("0", state.originX + 6, state.originY + 6);
    ctx.restore();
  }

  function drawPoints() {
    for (const point of state.points) {
      const screenPoint = worldToScreen(point.x, point.y);
      ctx.save();
      ctx.fillStyle = point.color;
      ctx.beginPath();
      ctx.arc(screenPoint.x, screenPoint.y, point.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function getFunctionDotRadiusPx() {
    const rawDiameter = readCssVar("--function-dot-diameter-mm", "2");
    const diameterMm = Number.parseFloat(rawDiameter);

    if (!Number.isFinite(diameterMm) || diameterMm <= 0) {
      return CSS_PX_PER_MM;
    }

    return (diameterMm * CSS_PX_PER_MM) / 2;
  }

  function drawFunctionDots(range) {
    if (typeof state.plotFunction !== "function") {
      return;
    }

    const dotRadiusPx = getFunctionDotRadiusPx();
    const step = state.plotStep;
    const startX = Math.ceil((range.minX - PLOT_X_EPSILON) / step) * step;
    const estimatedSamples = Math.ceil((range.maxX - startX) / step) + 2;
    const sampleCount = Math.max(
      0,
      Math.min(MAX_FUNCTION_SAMPLES, estimatedSamples),
    );

    ctx.save();
    let drawnIndex = 0;

    for (let i = 0; i < sampleCount; i += 1) {
      const x = startX + i * step;
      if (x > range.maxX + PLOT_X_EPSILON) {
        break;
      }

      const sampleX = Math.abs(x) < PLOT_X_EPSILON ? 0 : x;
      let y;

      try {
        y = state.plotFunction(sampleX);
      } catch {
        continue;
      }

      if (!Number.isFinite(y)) {
        continue;
      }

      const point = worldToScreen(sampleX, y);
      if (point.y < -dotRadiusPx || point.y > state.height + dotRadiusPx) {
        continue;
      }

      ctx.fillStyle = getFunctionDotColor(sampleX, range, drawnIndex);
      ctx.beginPath();
      ctx.arc(point.x, point.y, dotRadiusPx, 0, Math.PI * 2);
      ctx.fill();
      drawnIndex += 1;
    }

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);
    drawAxes();
    const range = getVisibleRanges();
    drawXAxisTicksAndLabels(range);
    drawYAxisTicksAndLabels(range);
    drawOriginLabel();
    drawFunctionDots(range);
    drawPoints();
  }

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const displayWidth = canvas.clientWidth;
    const displayHeight = canvas.clientHeight;

    canvas.width = Math.max(1, Math.round(displayWidth * dpr));
    canvas.height = Math.max(1, Math.round(displayHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.width = displayWidth;
    state.height = displayHeight;
    state.originX = state.width / 2;
    state.originY = state.height / 2;

    render();
  }

  function addPoint(x, y, color = "red", radius = 4) {
    state.points.push({ x, y, color, radius });
    render();
  }

  function setPixelsPerUnit(value) {
    if (!Number.isFinite(value) || value <= 0) {
      return;
    }

    state.pixelsPerUnit = value;
    render();
  }

  function setPlotFunction(fn) {
    if (fn !== null && typeof fn !== "function") {
      return false;
    }

    state.plotFunction = fn;
    render();
    return true;
  }

  function setPlotExpression(expression) {
    if (typeof expression !== "string") {
      return false;
    }

    const compiled = createPlotFunctionFromExpression(expression);
    if (!compiled) {
      return false;
    }

    state.plotExpression = expression;
    state.plotFunction = compiled;
    render();
    return true;
  }

  function setPlotStep(stepValue) {
    const step = Number.parseFloat(stepValue);
    if (!Number.isFinite(step) || step <= 0) {
      return false;
    }

    state.plotStep = step;
    render();
    return true;
  }

  function setValidationState(inputElement, isValid) {
    if (!inputElement) {
      return;
    }

    inputElement.classList.toggle("invalid", !isValid);
  }

  function populatePresetSelect(selectElement) {
    if (!(selectElement instanceof HTMLSelectElement)) {
      return;
    }

    selectElement.innerHTML = "";

    const customOption = document.createElement("option");
    customOption.value = "";
    customOption.textContent = "Custom expression";
    selectElement.appendChild(customOption);

    for (const group of PLOT_PRESET_GROUPS) {
      const optGroup = document.createElement("optgroup");
      optGroup.label = group.label;

      for (const item of group.items) {
        const option = document.createElement("option");
        option.value = item.expression;
        option.textContent = `${item.label}: ${item.expression}`;
        if (Number.isFinite(item.step) && item.step > 0) {
          option.dataset.step = String(item.step);
        }
        optGroup.appendChild(option);
      }

      selectElement.appendChild(optGroup);
    }
  }

  function syncPresetToExpression(selectElement, expression) {
    if (!(selectElement instanceof HTMLSelectElement)) {
      return;
    }

    const canonical = canonicalizeExpression(expression);
    const presetExpression = PRESET_BY_CANONICAL_EXPRESSION.get(canonical);
    selectElement.value = presetExpression || "";
  }

  function initializeControls() {
    const stepInput = document.getElementById("plot-step");
    const presetSelect = document.getElementById("plot-preset");
    const expressionInput = document.getElementById("plot-expression");
    const errorElement = document.getElementById("plot-error");

    if (
      !(stepInput instanceof HTMLInputElement) ||
      !(presetSelect instanceof HTMLSelectElement) ||
      !(expressionInput instanceof HTMLInputElement) ||
      !(errorElement instanceof HTMLElement)
    ) {
      return;
    }

    populatePresetSelect(presetSelect);
    stepInput.value = String(state.plotStep);
    expressionInput.value = state.plotExpression;
    syncPresetToExpression(presetSelect, state.plotExpression);
    errorElement.textContent = "";

    stepInput.addEventListener("input", function onStepInput() {
      const valid = setPlotStep(stepInput.value);
      setValidationState(stepInput, valid);
    });

    presetSelect.addEventListener("change", function onPresetChange() {
      const selectedExpression = presetSelect.value;
      if (!selectedExpression) {
        return;
      }

      const selectedOption = presetSelect.options[presetSelect.selectedIndex];
      const presetStep = selectedOption
        ? Number.parseFloat(selectedOption.dataset.step || "")
        : NaN;
      if (Number.isFinite(presetStep) && presetStep > 0) {
        stepInput.value = String(presetStep);
        setPlotStep(presetStep);
        setValidationState(stepInput, true);
      }

      expressionInput.value = selectedExpression;
      const valid = setPlotExpression(selectedExpression);
      setValidationState(expressionInput, valid);

      if (valid) {
        errorElement.textContent = "";
        return;
      }

      errorElement.textContent =
        "Invalid function. Example: sin(x), x * x / 10, or cos(x) + 2.";
    });

    expressionInput.addEventListener("input", function onExpressionInput() {
      const valid = setPlotExpression(expressionInput.value);
      setValidationState(expressionInput, valid);
      syncPresetToExpression(presetSelect, expressionInput.value);

      if (valid) {
        errorElement.textContent = "";
        return;
      }

      errorElement.textContent =
        "Invalid function. Example: sin(x), x * x / 10, or cos(x) + 2.";
    });
  }

  window.planeApi = {
    addPoint,
    render,
    setPlotFunction,
    setPlotExpression,
    setPlotStep,
    setPixelsPerUnit,
    screenToWorld,
    worldToScreen,
  };

  initializeControls();
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
})();
