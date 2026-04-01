import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Separator } from './ui/separator';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import {
  AlertTriangle,
  Building2,
  Flame,
  Droplets,
  Zap,
  Wind,
  Home,
  Shield,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import type { CalculationResults, RiskLevel } from '../types';

interface ResultsDisplayProps {
  results: CalculationResults;
}

function getRiskColor(risk: RiskLevel): string {
  switch (risk) {
    case 'Low':
      return 'bg-green-500';
    case 'Medium':
      return 'bg-yellow-500';
    case 'High':
      return 'bg-red-500';
  }
}

function getRiskBadgeVariant(risk: RiskLevel): 'default' | 'secondary' | 'destructive' {
  switch (risk) {
    case 'Low':
      return 'secondary';
    case 'Medium':
      return 'default';
    case 'High':
      return 'destructive';
  }
}

export function ResultsDisplay({ results }: ResultsDisplayProps) {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Warnings Section */}
      {results.warnings.length > 0 && (
        <Alert variant="destructive">
          <ShieldAlert className="h-5 w-5" />
          <AlertTitle>Critical Warnings</AlertTitle>
          <AlertDescription>
            <ul className="mt-2 space-y-1">
              {results.warnings.map((warning, idx) => (
                <li key={idx}>{warning}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Risk Levels */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Risk Assessment
          </CardTitle>
          <CardDescription>Color-coded risk levels for your location</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">Flood Risk</span>
                <Badge variant={getRiskBadgeVariant(results.risks.floodRisk)}>
                  {results.risks.floodRisk}
                </Badge>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${getRiskColor(results.risks.floodRisk)}`}
                  style={{
                    width:
                      results.risks.floodRisk === 'Low'
                        ? '33%'
                        : results.risks.floodRisk === 'Medium'
                        ? '66%'
                        : '100%',
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">Earthquake Risk</span>
                <Badge variant={getRiskBadgeVariant(results.risks.earthquakeRisk)}>
                  {results.risks.earthquakeRisk}
                </Badge>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${getRiskColor(results.risks.earthquakeRisk)}`}
                  style={{
                    width:
                      results.risks.earthquakeRisk === 'Low'
                        ? '33%'
                        : results.risks.earthquakeRisk === 'Medium'
                        ? '66%'
                        : '100%',
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-medium">Heat Risk</span>
                <Badge variant={getRiskBadgeVariant(results.risks.heatRisk)}>
                  {results.risks.heatRisk}
                </Badge>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full ${getRiskColor(results.risks.heatRisk)}`}
                  style={{
                    width:
                      results.risks.heatRisk === 'Low'
                        ? '33%'
                        : results.risks.heatRisk === 'Medium'
                        ? '66%'
                        : '100%',
                  }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Foundation and Structural */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Foundation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Foundation Recommendation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="font-semibold text-lg">{results.foundation.type}</p>
              <p className="text-sm text-gray-600 mt-2">{results.foundation.details}</p>
            </div>
            {results.foundation.raisedPlinth && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Raised Plinth Required</AlertTitle>
                <AlertDescription>{results.foundation.raisedPlinth}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Structural */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" />
              Structural Recommendation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="font-semibold text-lg">{results.structural.recommendation}</p>
            </div>
            <ul className="space-y-1 text-sm">
              {results.structural.details.map((detail, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* Door Design */}
      <Card>
        <CardHeader>
          <CardTitle>Door Design (Code-Compliant)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-gray-600">Opening Direction</p>
              <p className="font-semibold">{results.door.direction}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Material</p>
              <p className="font-semibold">{results.door.material}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Dimensions</p>
              <p className="font-semibold">{results.door.dimensions}</p>
            </div>
          </div>
          <Separator />
          <p className="text-sm text-gray-700">{results.door.reasoning}</p>
        </CardContent>
      </Card>

      {/* Fire Safety */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500" />
            Fire Safety (Fire Safety Provisions 2016)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-orange-50 rounded-lg">
              <p className="text-sm text-gray-600">Fire Extinguishers</p>
              <p className="text-2xl font-bold text-orange-600">{results.fireSafety.extinguishers}</p>
            </div>
            <div className="p-4 bg-orange-50 rounded-lg">
              <p className="text-sm text-gray-600">Smoke Detectors</p>
              <p className="text-2xl font-bold text-orange-600">
                {results.fireSafety.smokeDetectors ? 'Required' : 'Optional'}
              </p>
            </div>
            <div className="p-4 bg-orange-50 rounded-lg">
              <p className="text-sm text-gray-600">Fire Alarm System</p>
              <p className="text-2xl font-bold text-orange-600">
                {results.fireSafety.fireAlarmSystem ? 'Required' : 'Optional'}
              </p>
            </div>
          </div>
          <ul className="space-y-1 text-sm">
            {results.fireSafety.details.map((detail, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-orange-600 mt-0.5 flex-shrink-0" />
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Emergency Safety Equipment */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Flood Safety */}
        {results.floodSafety.required && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Droplets className="h-5 w-5 text-blue-500" />
                Flood Safety Equipment
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {results.floodSafety.equipment.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Earthquake Safety */}
        {results.earthquakeSafety.required && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-purple-500" />
                Earthquake Safety
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="font-semibold text-sm mb-2">Emergency Equipment:</p>
                <ul className="space-y-1">
                  {results.earthquakeSafety.equipment.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-purple-600 mt-0.5 flex-shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Separator />
              <div>
                <p className="font-semibold text-sm mb-2">Recommendations:</p>
                <ul className="space-y-1">
                  {results.earthquakeSafety.recommendations.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-purple-600 mt-0.5 flex-shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Electrical Safety */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-yellow-500" />
            Electrical Safety (Short Circuit Protection)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="font-semibold text-sm mb-2">Required Components:</p>
            <ul className="space-y-2">
              {results.electricalSafety.components.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                  <span className="font-medium">{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <Separator />
          <div>
            <p className="font-semibold text-sm mb-2">Installation Guidelines:</p>
            <ul className="space-y-1">
              {results.electricalSafety.details.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Ventilation & Heat Comfort */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wind className="h-5 w-5 text-cyan-500" />
            Ventilation & Heat Comfort
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-cyan-50 rounded-lg">
              <p className="text-sm text-gray-600">Ceiling Fans Required</p>
              <p className="text-2xl font-bold text-cyan-600">{results.ventilationHeat.fans}</p>
            </div>
            <div className="p-4 bg-cyan-50 rounded-lg">
              <p className="text-sm text-gray-600">Windows Required</p>
              <p className="text-2xl font-bold text-cyan-600">{results.ventilationHeat.windows}</p>
            </div>
          </div>
          <ul className="space-y-1 text-sm">
            {results.ventilationHeat.additionalRequirements.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-600 mt-0.5 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Water Requirements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Droplets className="h-5 w-5 text-blue-500" />
            Water Requirements
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-gray-600">Tap Points (Nalka)</p>
            <p className="text-2xl font-bold text-blue-600">{results.waterRequirements.tapPoints}</p>
          </div>
          <ul className="space-y-1 text-sm">
            {results.waterRequirements.details.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
