"""Deterministic models and separately computed checks for the teaching slice."""

import math
from typing import Literal

from pint import UnitRegistry
from pydantic import BaseModel, ConfigDict, Field


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Incline(Contract):
    angle_deg: float = Field(ge=0, le=75, description="坡度，单位 °")
    friction: float = Field(ge=0, le=1.5, description="动摩擦系数")
    mass_kg: float = Field(ge=0.1, le=100)
    initial_speed: float = Field(ge=0.1, le=20, description="初始沿斜面向下速度，m/s")
    distance_m: float = Field(ge=0.1, le=30, description="沿斜面目标位移，m")
    gravity: float = Field(ge=1, le=20, description="重力加速度，m/s²")


DEMO = Incline(angle_deg=30, friction=0.2, mass_kg=2, initial_speed=1, distance_m=2, gravity=10)
MODEL_VERSION = "incline.sliding.v1"
_UNITS = UnitRegistry()
_DISTANCE_TOL = 1e-9


class Result(Contract):
    status: Literal["reached", "stopped"]
    acceleration: float
    normal_force: float
    friction_force: float
    distance: float
    elapsed: float
    final_speed: float


class Verification(Contract):
    passed: bool
    gravity_work: float
    friction_work: float
    kinetic_change: float
    energy_residual: float
    motion_residual: float
    force_residual: float


def solve_incline(model: Incline) -> Result:
    angle = _UNITS.Quantity(model.angle_deg, "degree").to("radian").magnitude
    normal = model.mass_kg * model.gravity * math.cos(angle)
    friction_force = -model.friction * normal
    acceleration = model.gravity * math.sin(angle) + friction_force / model.mass_kg
    speed = model.initial_speed
    stop_distance = -speed**2 / (2 * acceleration) if acceleration < 0 else math.inf
    reached = stop_distance + _DISTANCE_TOL >= model.distance_m
    distance = min(model.distance_m, stop_distance)
    final_speed = math.sqrt(max(0, speed**2 + 2 * acceleration * distance)) if reached else 0.0
    return Result(
        status="reached" if reached else "stopped",
        acceleration=acceleration,
        normal_force=normal,
        friction_force=friction_force,
        distance=distance,
        elapsed=2 * distance / (speed + final_speed),
        final_speed=final_speed,
    )


def verify_incline(model: Incline, result: Result) -> Verification:
    angle = math.radians(model.angle_deg)
    height_drop = result.distance * math.sin(angle)
    gravity_work = model.mass_kg * model.gravity * height_drop
    expected_normal = model.mass_kg * model.gravity * math.cos(angle)
    friction_work = -model.friction * expected_normal * result.distance
    kinetic_change = 0.5 * model.mass_kg * (result.final_speed**2 - model.initial_speed**2)
    energy_residual = kinetic_change - gravity_work - friction_work
    motion_residual = result.distance - 0.5 * (model.initial_speed + result.final_speed) * result.elapsed
    force_residual = result.acceleration * model.mass_kg - (
        model.mass_kg * model.gravity * math.sin(angle) - model.friction * expected_normal
    )
    event_ok = (
        abs(result.distance - model.distance_m) <= _DISTANCE_TOL
        if result.status == "reached"
        else result.distance < model.distance_m - _DISTANCE_TOL and result.final_speed <= 1e-9
    )
    passed = (
        event_ok
        and result.distance > 0
        and result.elapsed > 0
        and result.final_speed >= 0
        and math.isclose(result.normal_force, expected_normal, abs_tol=1e-9, rel_tol=1e-8)
        and math.isclose(result.friction_force, -model.friction * expected_normal, abs_tol=1e-9, rel_tol=1e-8)
        and abs(energy_residual) <= 1e-8 * (1 + abs(gravity_work) + abs(friction_work))
        and abs(motion_residual) <= 1e-8 * (1 + result.distance)
        and abs(force_residual) <= 1e-8 * (1 + expected_normal)
    )
    return Verification(
        passed=passed, gravity_work=gravity_work, friction_work=friction_work,
        kinetic_change=kinetic_change, energy_residual=energy_residual,
        motion_residual=motion_residual, force_residual=force_residual,
    )
