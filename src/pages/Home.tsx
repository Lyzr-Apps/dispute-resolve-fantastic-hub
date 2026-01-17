import { useState } from 'react'
import { callAIAgent, uploadFiles, type NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  FileText,
  AlertCircle,
  CheckCircle,
  Clock,
  Upload,
  Send,
  RefreshCw,
  ChevronRight,
  AlertTriangle,
  Shield,
  TrendingUp,
  DollarSign,
  Calendar,
  User,
  MapPin,
  CreditCard,
  Loader2,
  XCircle,
  Info,
  Eye,
  Download,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// =============================================================================
// Agent IDs from workflow.json
// =============================================================================
const AGENT_IDS = {
  CLASSIFICATION: '696bde77a5272eccb326e30e',
  CASE_COORDINATOR: '696bdf169ea90559bbf40554',
  CARD_DISPUTE: '696bde909ea90559bbf4052a',
  ATM_DISPUTE: '696bdea39ea90559bbf40531',
  ACH_DISPUTE: '696bdeb7a5272eccb326e31b',
  ZELLE_DISPUTE: '696bdecba5272eccb326e31c',
  AUTH_HOLD: '696bdee0a5272eccb326e32c',
  EVIDENCE_ANALYSIS: '696bdef59ea90559bbf4054f',
  HUMAN_REVIEW: '696bdf319ea90559bbf4055e',
  COMPLIANCE: '696bdf4a9ea90559bbf40563',
} as const

// =============================================================================
// TypeScript Interfaces (from ACTUAL test responses)
// =============================================================================

// Dispute Classification Response
interface ClassificationResult {
  dispute_type: string
  transaction_id: string
  amount: number
  transaction_date: string
  merchant_name: string
  customer_statement: string
  extracted_parameters: {
    account_number: string
    card_last_four: string
    location: string
    dispute_reason: string
  }
  confidence_score: number
  missing_fields: string[]
  classification_rationale: string
}

// Case Processing Coordinator Response
interface SubAgentResult {
  agent_name: string
  analysis: string
  recommendation: string
  confidence: number
}

interface CaseCoordinatorResult {
  case_id: string
  dispute_type: string
  sub_agent_results: SubAgentResult[]
  overall_confidence: number
  resolution_path: 'autonomous' | 'human_review'
  final_recommendation: string
  reasoning: string
}

// Card Dispute Response
interface CardDisputeResult {
  dispute_id: string
  card_network: string
  chargeback_eligible: boolean
  chargeback_reason_code: string
  merchant_response: string
  evidence_package: {
    transaction_receipt: boolean
    cardholder_statement: boolean
    merchant_documentation: boolean
    fraud_indicators: string[]
  }
  provisional_credit_recommended: boolean
  estimated_resolution_days: number
  compliance_status: string
  confidence_score: number
  next_steps: string[]
}

// Evidence Analysis Response
interface EvidenceAnalysisResult {
  dispute_id: string
  evidence_sources: string[]
  documents_collected: {
    customer_statements: number
    transaction_receipts: number
    merchant_responses: number
    network_logs: number
    fraud_reports: number
  }
  authenticity_validation: {
    all_authentic: boolean
    suspicious_documents: string[]
    validation_details: string
  }
  evidence_completeness_score: number
  evidence_consistency_score: number
  overall_confidence_score: number
  discrepancies_found: string[]
  human_review_required: boolean
  human_review_reason: string
  recommendation: string
  next_steps: string[]
}

// Human Review Response
interface HumanReviewResult {
  case_id: string
  dispute_type: string
  escalation_reason: string
  evidence_package: {
    customer_documents: string[]
    merchant_responses: string[]
    network_logs: string[]
    fraud_reports: string[]
  }
  confidence_breakdown: {
    classification_confidence: number
    evidence_completeness: number
    evidence_consistency: number
    overall_confidence: number
  }
  recommended_action: string
  analyst_decision: string
  analyst_notes: string
  decision_rationale: string
  model_feedback: {
    feedback_captured: boolean
    improvement_areas: string[]
  }
  next_steps: string[]
}

// Compliance Logging Response
interface ComplianceResult {
  audit_log_id: string
  case_id: string
  system_actions_logged: string[]
  inter_bank_communications: Array<{
    timestamp: string
    communication_type: string
    source: string
    destination: string
    content_summary: string
  }>
  audit_trail_complete: boolean
  missing_documentation: string[]
  regulatory_compliance: {
    regulation_e_compliant: boolean
    regulation_z_compliant: boolean
    compliance_gaps: string[]
  }
  report_generated: boolean
  report_id: string
  compliance_violations_found: boolean
  violation_details: string[]
  next_steps: string[]
}

// =============================================================================
// Dispute Form State
// =============================================================================
interface DisputeFormData {
  transactionId: string
  amount: string
  transactionDate: string
  merchantName: string
  cardLastFour: string
  cardType: string
  description: string
}

// =============================================================================
// Processing State
// =============================================================================
interface ProcessingState {
  step: 'idle' | 'classification' | 'coordination' | 'resolution' | 'complete'
  classification?: NormalizedAgentResponse
  coordination?: NormalizedAgentResponse
  cardDispute?: NormalizedAgentResponse
  evidenceAnalysis?: NormalizedAgentResponse
  humanReview?: NormalizedAgentResponse
  compliance?: NormalizedAgentResponse
}

// =============================================================================
// Component: Dispute Intake Form
// =============================================================================
function DisputeIntakeForm({
  onSubmit,
  loading,
}: {
  onSubmit: (data: DisputeFormData) => void
  loading: boolean
}) {
  const [formData, setFormData] = useState<DisputeFormData>({
    transactionId: '',
    amount: '',
    transactionDate: '',
    merchantName: '',
    cardLastFour: '',
    cardType: 'Visa',
    description: '',
  })

  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setUploadedFiles(Array.from(e.target.files))
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="transactionId">Transaction ID (Optional)</Label>
          <Input
            id="transactionId"
            placeholder="TXN-20260115-001"
            value={formData.transactionId}
            onChange={(e) => setFormData((prev) => ({ ...prev, transactionId: e.target.value }))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">Amount *</Label>
          <div className="relative">
            <DollarSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="amount"
              type="number"
              step="0.01"
              placeholder="1250.00"
              className="pl-9"
              required
              value={formData.amount}
              onChange={(e) => setFormData((prev) => ({ ...prev, amount: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="transactionDate">Transaction Date *</Label>
          <div className="relative">
            <Calendar className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="transactionDate"
              type="date"
              className="pl-9"
              required
              value={formData.transactionDate}
              onChange={(e) => setFormData((prev) => ({ ...prev, transactionDate: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="merchantName">Merchant Name *</Label>
          <Input
            id="merchantName"
            placeholder="TechGadgets Inc"
            required
            value={formData.merchantName}
            onChange={(e) => setFormData((prev) => ({ ...prev, merchantName: e.target.value }))}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="cardLastFour">Card Last 4 Digits *</Label>
          <div className="relative">
            <CreditCard className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              id="cardLastFour"
              placeholder="4532"
              maxLength={4}
              pattern="\d{4}"
              className="pl-9"
              required
              value={formData.cardLastFour}
              onChange={(e) => setFormData((prev) => ({ ...prev, cardLastFour: e.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="cardType">Card Type *</Label>
          <select
            id="cardType"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={formData.cardType}
            onChange={(e) => setFormData((prev) => ({ ...prev, cardType: e.target.value }))}
          >
            <option value="Visa">Visa</option>
            <option value="Mastercard">Mastercard</option>
            <option value="Amex">American Express</option>
            <option value="Discover">Discover</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Dispute Description *</Label>
        <Textarea
          id="description"
          placeholder="Customer states they never made this purchase and card was in their possession..."
          rows={4}
          required
          value={formData.description}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="documents">Supporting Documents (Optional)</Label>
        <div className="flex items-center gap-2">
          <Input
            id="documents"
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
            onChange={handleFileChange}
            className="cursor-pointer"
          />
          <Upload className="h-4 w-4 text-muted-foreground" />
        </div>
        {uploadedFiles.length > 0 && (
          <div className="text-sm text-muted-foreground">
            {uploadedFiles.length} file(s) selected: {uploadedFiles.map((f) => f.name).join(', ')}
          </div>
        )}
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={loading}>
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing Dispute...
          </>
        ) : (
          <>
            <Send className="mr-2 h-4 w-4" />
            Submit Dispute
          </>
        )}
      </Button>
    </form>
  )
}

// =============================================================================
// Component: Classification Results
// =============================================================================
function ClassificationResults({ response }: { response: NormalizedAgentResponse }) {
  if (response.status === 'error') {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        <XCircle className="h-5 w-5" />
        <span>{response.message || 'Classification failed'}</span>
      </div>
    )
  }

  const result = response.result as ClassificationResult

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            Classification Complete
          </CardTitle>
          <Badge variant="secondary" className="text-lg">
            {result.dispute_type}
          </Badge>
        </div>
        <CardDescription>
          Confidence Score: {((result.confidence_score || 0) * 100).toFixed(0)}%
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <div className="text-sm font-medium text-muted-foreground">Transaction Amount</div>
            <div className="text-2xl font-bold text-green-600">${result.amount?.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-sm font-medium text-muted-foreground">Transaction Date</div>
            <div className="text-lg font-semibold">{result.transaction_date}</div>
          </div>
          <div>
            <div className="text-sm font-medium text-muted-foreground">Merchant</div>
            <div className="text-lg font-semibold">{result.merchant_name}</div>
          </div>
          <div>
            <div className="text-sm font-medium text-muted-foreground">Card Ending</div>
            <div className="text-lg font-semibold">****{result.extracted_parameters?.card_last_four}</div>
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Dispute Reason</div>
          <div className="text-sm bg-muted p-3 rounded-md">
            {result.extracted_parameters?.dispute_reason}
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Customer Statement</div>
          <div className="text-sm bg-muted p-3 rounded-md">{result.customer_statement}</div>
        </div>

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Classification Rationale</div>
          <div className="text-sm bg-blue-50 p-3 rounded-md text-blue-900">
            {result.classification_rationale}
          </div>
        </div>

        {result.missing_fields && result.missing_fields.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-yellow-200 bg-yellow-50 p-3">
            <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
            <div>
              <div className="text-sm font-medium text-yellow-900">Missing Information</div>
              <div className="text-xs text-yellow-700 mt-1">
                {result.missing_fields.join(', ')}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Component: Case Coordination Results
// =============================================================================
function CaseCoordinationResults({ response }: { response: NormalizedAgentResponse }) {
  if (response.status === 'error') {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
        <XCircle className="h-5 w-5" />
        <span>{response.message || 'Coordination failed'}</span>
      </div>
    )
  }

  const result = response.result as CaseCoordinatorResult

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-blue-600" />
            Case Processing Complete
          </CardTitle>
          <Badge
            variant={result.resolution_path === 'autonomous' ? 'default' : 'secondary'}
            className="text-sm"
          >
            {result.resolution_path === 'autonomous' ? 'Autonomous Resolution' : 'Human Review Required'}
          </Badge>
        </div>
        <CardDescription>Case ID: {result.case_id}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-medium">Overall Confidence</div>
            <div className="text-sm font-bold">
              {((result.overall_confidence || 0) * 100).toFixed(1)}%
            </div>
          </div>
          <Progress value={(result.overall_confidence || 0) * 100} className="h-2" />
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-3">Sub-Agent Analysis</div>
          <div className="space-y-3">
            {result.sub_agent_results?.map((subAgent, idx) => (
              <Card key={idx} className="bg-muted/50">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-sm">{subAgent.agent_name}</div>
                    <Badge variant="outline">{(subAgent.confidence * 100).toFixed(0)}%</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">{subAgent.analysis}</div>
                  <div className="flex items-center gap-2 text-xs">
                    <ChevronRight className="h-3 w-3" />
                    <span className="font-medium">Recommendation:</span>
                    <span>{subAgent.recommendation}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Final Recommendation</div>
          <div className="text-sm bg-green-50 border border-green-200 p-3 rounded-md text-green-900 font-medium">
            {result.final_recommendation}
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-muted-foreground mb-2">Reasoning</div>
          <div className="text-sm bg-muted p-3 rounded-md">{result.reasoning}</div>
        </div>
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Component: Card Dispute Details
// =============================================================================
function CardDisputeDetails({ response }: { response: NormalizedAgentResponse }) {
  if (response.status === 'error') {
    return null
  }

  const result = response.result as CardDisputeResult

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-blue-600" />
          Card Dispute Analysis
        </CardTitle>
        <CardDescription>Network: {result.card_network}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex items-center gap-3 p-3 border rounded-lg">
            {result.chargeback_eligible ? (
              <CheckCircle className="h-5 w-5 text-green-600" />
            ) : (
              <XCircle className="h-5 w-5 text-red-600" />
            )}
            <div>
              <div className="text-sm font-medium">Chargeback Eligible</div>
              <div className="text-xs text-muted-foreground">
                Code: {result.chargeback_reason_code}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 border rounded-lg">
            {result.provisional_credit_recommended ? (
              <CheckCircle className="h-5 w-5 text-green-600" />
            ) : (
              <XCircle className="h-5 w-5 text-red-600" />
            )}
            <div>
              <div className="text-sm font-medium">Provisional Credit</div>
              <div className="text-xs text-muted-foreground">
                {result.provisional_credit_recommended ? 'Recommended' : 'Not Recommended'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 border rounded-lg">
            <Clock className="h-5 w-5 text-blue-600" />
            <div>
              <div className="text-sm font-medium">Est. Resolution</div>
              <div className="text-xs text-muted-foreground">
                {result.estimated_resolution_days} days
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 border rounded-lg">
            <Shield className="h-5 w-5 text-purple-600" />
            <div>
              <div className="text-sm font-medium">Compliance</div>
              <div className="text-xs text-muted-foreground">{result.compliance_status}</div>
            </div>
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-3">Evidence Package</div>
          <div className="grid gap-2 md:grid-cols-2">
            <div className="flex items-center gap-2 text-sm">
              {result.evidence_package?.transaction_receipt ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-gray-400" />
              )}
              <span>Transaction Receipt</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              {result.evidence_package?.cardholder_statement ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-gray-400" />
              )}
              <span>Cardholder Statement</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              {result.evidence_package?.merchant_documentation ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-gray-400" />
              )}
              <span>Merchant Documentation</span>
            </div>
          </div>
        </div>

        {result.evidence_package?.fraud_indicators &&
          result.evidence_package.fraud_indicators.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-2">Fraud Indicators</div>
              <div className="space-y-1">
                {result.evidence_package.fraud_indicators.map((indicator, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm">
                    <AlertCircle className="h-4 w-4 text-red-600 mt-0.5" />
                    <span>{indicator}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        <Separator />

        <div>
          <div className="text-sm font-medium mb-2">Next Steps</div>
          <div className="space-y-2">
            {result.next_steps?.map((step, idx) => (
              <div key={idx} className="flex items-start gap-2 text-sm">
                <ChevronRight className="h-4 w-4 text-blue-600 mt-0.5" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Component: Evidence Analysis
// =============================================================================
function EvidenceAnalysisDetails({ response }: { response: NormalizedAgentResponse }) {
  if (response.status === 'error') {
    return null
  }

  const result = response.result as EvidenceAnalysisResult

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-purple-600" />
          Evidence Analysis
        </CardTitle>
        <CardDescription>Case ID: {result.dispute_id}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium">Evidence Completeness</div>
              <div className="text-sm font-bold">
                {((result.evidence_completeness_score || 0) * 100).toFixed(0)}%
              </div>
            </div>
            <Progress value={(result.evidence_completeness_score || 0) * 100} className="h-2" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium">Evidence Consistency</div>
              <div className="text-sm font-bold">
                {((result.evidence_consistency_score || 0) * 100).toFixed(0)}%
              </div>
            </div>
            <Progress value={(result.evidence_consistency_score || 0) * 100} className="h-2" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-medium">Overall Confidence</div>
              <div className="text-sm font-bold">
                {((result.overall_confidence_score || 0) * 100).toFixed(0)}%
              </div>
            </div>
            <Progress
              value={(result.overall_confidence_score || 0) * 100}
              className="h-2"
            />
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-3">Documents Collected</div>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(result.documents_collected || {}).map(([key, value]) => (
              <div key={key} className="flex items-center justify-between p-2 border rounded">
                <span className="text-xs capitalize">
                  {key.replace(/_/g, ' ')}
                </span>
                <Badge variant="secondary">{value}</Badge>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-2">Evidence Sources</div>
          <div className="flex flex-wrap gap-2">
            {result.evidence_sources?.map((source, idx) => (
              <Badge key={idx} variant="outline">
                {source}
              </Badge>
            ))}
          </div>
        </div>

        {result.discrepancies_found && result.discrepancies_found.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="text-sm font-medium mb-2 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                Discrepancies Found
              </div>
              <div className="space-y-1">
                {result.discrepancies_found.map((disc, idx) => (
                  <div key={idx} className="text-sm bg-yellow-50 border border-yellow-200 p-2 rounded">
                    {disc}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {result.human_review_required && (
          <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 p-4">
            <AlertCircle className="h-5 w-5 text-orange-600 mt-0.5" />
            <div className="flex-1">
              <div className="text-sm font-medium text-orange-900">Human Review Required</div>
              <div className="text-xs text-orange-700 mt-1">{result.human_review_reason}</div>
            </div>
          </div>
        )}

        <Separator />

        <div>
          <div className="text-sm font-medium mb-2">Recommendation</div>
          <div className="text-sm bg-blue-50 border border-blue-200 p-3 rounded-md text-blue-900 font-medium">
            {result.recommendation}
          </div>
        </div>

        {result.next_steps && result.next_steps.length > 0 && (
          <div>
            <div className="text-sm font-medium mb-2">Next Steps</div>
            <div className="space-y-2">
              {result.next_steps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-2 text-sm">
                  <ChevronRight className="h-4 w-4 text-blue-600 mt-0.5" />
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Component: Human Review Details
// =============================================================================
function HumanReviewDetails({ response }: { response: NormalizedAgentResponse }) {
  if (response.status === 'error') {
    return null
  }

  const result = response.result as HumanReviewResult

  return (
    <Card className="border-orange-200 bg-orange-50/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5 text-orange-600" />
          Human Review - Analyst Dashboard
        </CardTitle>
        <CardDescription>Case: {result.case_id}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-orange-300 bg-orange-100 p-4">
          <AlertTriangle className="h-5 w-5 text-orange-700 mt-0.5" />
          <div>
            <div className="font-semibold text-orange-900">Escalation Reason</div>
            <div className="text-sm text-orange-800 mt-1">{result.escalation_reason}</div>
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-3">Confidence Breakdown</div>
          <div className="space-y-3">
            {Object.entries(result.confidence_breakdown || {}).map(([key, value]) => (
              <div key={key}>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-xs capitalize">{key.replace(/_/g, ' ')}</div>
                  <div className="text-xs font-bold">{((value as number) * 100).toFixed(0)}%</div>
                </div>
                <Progress value={(value as number) * 100} className="h-1.5" />
              </div>
            ))}
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-3">Evidence Package</div>
          <div className="space-y-3">
            {Object.entries(result.evidence_package || {}).map(([category, items]) => (
              <div key={category}>
                <div className="text-xs font-medium text-muted-foreground mb-1 capitalize">
                  {category.replace(/_/g, ' ')}
                </div>
                <div className="space-y-1">
                  {(items as string[]).map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs bg-white p-2 rounded border">
                      <FileText className="h-3 w-3 text-blue-600" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <Separator />

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <div className="text-sm font-medium text-muted-foreground mb-1">
              Recommended Action
            </div>
            <Badge className="text-sm">{result.recommended_action}</Badge>
          </div>
          <div>
            <div className="text-sm font-medium text-muted-foreground mb-1">Analyst Decision</div>
            <Badge variant="outline" className="text-sm">
              {result.analyst_decision}
            </Badge>
          </div>
        </div>

        {result.next_steps && result.next_steps.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="text-sm font-medium mb-2">Next Steps for Analyst</div>
              <div className="space-y-2">
                {result.next_steps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm">
                    <ChevronRight className="h-4 w-4 text-orange-600 mt-0.5" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Component: Compliance Logging
// =============================================================================
function ComplianceDetails({ response }: { response: NormalizedAgentResponse }) {
  if (response.status === 'error') {
    return null
  }

  const result = response.result as ComplianceResult

  return (
    <Card className="border-green-200 bg-green-50/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-green-600" />
          Compliance & Audit Trail
        </CardTitle>
        <CardDescription>
          Audit Log: {result.audit_log_id} | Report: {result.report_id}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex items-center gap-3 p-3 border rounded-lg bg-white">
            {result.audit_trail_complete ? (
              <CheckCircle className="h-5 w-5 text-green-600" />
            ) : (
              <AlertCircle className="h-5 w-5 text-yellow-600" />
            )}
            <div>
              <div className="text-sm font-medium">Audit Trail</div>
              <div className="text-xs text-muted-foreground">
                {result.audit_trail_complete ? 'Complete' : 'Incomplete'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 border rounded-lg bg-white">
            {result.report_generated ? (
              <CheckCircle className="h-5 w-5 text-green-600" />
            ) : (
              <XCircle className="h-5 w-5 text-red-600" />
            )}
            <div>
              <div className="text-sm font-medium">Report Generated</div>
              <div className="text-xs text-muted-foreground">
                {result.report_generated ? 'Yes' : 'No'}
              </div>
            </div>
          </div>
        </div>

        <Separator />

        <div>
          <div className="text-sm font-medium mb-3">Regulatory Compliance</div>
          <div className="grid gap-2">
            <div className="flex items-center justify-between p-2 border rounded bg-white">
              <span className="text-sm">Regulation E</span>
              {result.regulatory_compliance?.regulation_e_compliant ? (
                <Badge className="bg-green-600">Compliant</Badge>
              ) : (
                <Badge variant="destructive">Non-Compliant</Badge>
              )}
            </div>
            <div className="flex items-center justify-between p-2 border rounded bg-white">
              <span className="text-sm">Regulation Z</span>
              {result.regulatory_compliance?.regulation_z_compliant ? (
                <Badge className="bg-green-600">Compliant</Badge>
              ) : (
                <Badge variant="secondary">N/A</Badge>
              )}
            </div>
          </div>
        </div>

        {result.system_actions_logged && result.system_actions_logged.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="text-sm font-medium mb-2">System Actions Logged</div>
              <div className="space-y-1">
                {result.system_actions_logged.map((action, idx) => (
                  <div key={idx} className="text-xs bg-white p-2 rounded border">
                    {action}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {result.inter_bank_communications && result.inter_bank_communications.length > 0 && (
          <>
            <Separator />
            <div>
              <div className="text-sm font-medium mb-2">Inter-Bank Communications</div>
              <div className="space-y-2">
                {result.inter_bank_communications.map((comm, idx) => (
                  <div key={idx} className="bg-white p-3 rounded border text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{comm.communication_type}</span>
                      <span className="text-muted-foreground">{comm.timestamp}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span>{comm.source}</span>
                      <ChevronRight className="h-3 w-3" />
                      <span>{comm.destination}</span>
                    </div>
                    <div>{comm.content_summary}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {result.compliance_violations_found && (
          <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
            <AlertCircle className="h-5 w-5 text-red-600 mt-0.5" />
            <div>
              <div className="text-sm font-medium text-red-900">Compliance Violations Found</div>
              {result.violation_details && result.violation_details.length > 0 && (
                <div className="text-xs text-red-700 mt-1 space-y-1">
                  {result.violation_details.map((detail, idx) => (
                    <div key={idx}>{detail}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// =============================================================================
// Component: Processing Timeline
// =============================================================================
function ProcessingTimeline({ currentStep }: { currentStep: ProcessingState['step'] }) {
  const steps = [
    { id: 'idle', label: 'Submit', icon: Send },
    { id: 'classification', label: 'Classification', icon: AlertCircle },
    { id: 'coordination', label: 'Processing', icon: RefreshCw },
    { id: 'resolution', label: 'Resolution', icon: TrendingUp },
    { id: 'complete', label: 'Complete', icon: CheckCircle },
  ]

  const currentIndex = steps.findIndex((s) => s.id === currentStep)

  return (
    <div className="flex items-center justify-between mb-6">
      {steps.map((step, idx) => {
        const Icon = step.icon
        const isActive = idx === currentIndex
        const isComplete = idx < currentIndex
        const isUpcoming = idx > currentIndex

        return (
          <div key={step.id} className="flex items-center flex-1">
            <div className="flex flex-col items-center flex-1">
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full border-2',
                  isComplete && 'bg-green-600 border-green-600 text-white',
                  isActive && 'bg-blue-600 border-blue-600 text-white animate-pulse',
                  isUpcoming && 'bg-gray-100 border-gray-300 text-gray-400'
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div
                className={cn(
                  'mt-2 text-xs font-medium',
                  isComplete && 'text-green-600',
                  isActive && 'text-blue-600',
                  isUpcoming && 'text-gray-400'
                )}
              >
                {step.label}
              </div>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={cn(
                  'h-0.5 flex-1 -mt-5',
                  isComplete && 'bg-green-600',
                  !isComplete && 'bg-gray-300'
                )}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// =============================================================================
// Main Home Component
// =============================================================================
export default function Home() {
  const [activeTab, setActiveTab] = useState<'submit' | 'dashboard'>('submit')
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [state, setState] = useState<ProcessingState>({ step: 'idle' })

  // Handle dispute submission
  const handleDisputeSubmit = async (formData: DisputeFormData) => {
    setProcessing(true)
    setError(null)
    setState({ step: 'classification' })

    try {
      // Step 1: Classification
      const classificationMessage = `Customer reports unauthorized charge of $${formData.amount} at merchant '${formData.merchantName}' on ${formData.cardType} card ending ${formData.cardLastFour}, transaction date ${formData.transactionDate}. ${formData.description}`

      const classificationResult = await callAIAgent(
        classificationMessage,
        AGENT_IDS.CLASSIFICATION
      )

      if (!classificationResult.success) {
        throw new Error(classificationResult.error || 'Classification failed')
      }

      setState((prev) => ({ ...prev, classification: classificationResult.response }))

      // Step 2: Case Coordination
      setState((prev) => ({ ...prev, step: 'coordination' }))

      const classData = classificationResult.response.result as ClassificationResult
      const coordinationMessage = `Process classified dispute: Type=${classData.dispute_type}, TransactionID=${formData.transactionId || 'TXN-' + Date.now()}, Amount=$${formData.amount}, Date=${formData.transactionDate}, Merchant=${formData.merchantName}, Category=Fraud`

      const coordinationResult = await callAIAgent(
        coordinationMessage,
        AGENT_IDS.CASE_COORDINATOR
      )

      if (!coordinationResult.success) {
        throw new Error(coordinationResult.error || 'Coordination failed')
      }

      setState((prev) => ({ ...prev, coordination: coordinationResult.response }))

      // Step 3: Specialized Processing (Card Dispute)
      setState((prev) => ({ ...prev, step: 'resolution' }))

      const cardDisputeMessage = `Process card fraud dispute for transaction ${formData.transactionId || 'TXN-' + Date.now()}, amount $${formData.amount}, merchant ${formData.merchantName}, cardholder denies authorization`

      const cardDisputeResult = await callAIAgent(cardDisputeMessage, AGENT_IDS.CARD_DISPUTE)

      setState((prev) => ({ ...prev, cardDispute: cardDisputeResult.response }))

      // Step 4: Evidence Analysis
      const evidenceMessage = `Analyze evidence for case DISP-2026-${Date.now()}: Card network confirms merchant ${formData.merchantName}, customer statement denies transaction, fraud detection flagged unusual activity, cardholder had card in possession, transaction amount $${formData.amount}`

      const evidenceResult = await callAIAgent(evidenceMessage, AGENT_IDS.EVIDENCE_ANALYSIS)

      setState((prev) => ({ ...prev, evidenceAnalysis: evidenceResult.response }))

      // Step 5: Check if human review needed
      const evidenceData = evidenceResult.response.result as EvidenceAnalysisResult
      if (evidenceData.human_review_required) {
        const humanReviewMessage = `Review escalated case DISP-2026-${Date.now()}: Card fraud dispute $${formData.amount}, confidence score ${(evidenceData.overall_confidence_score * 100).toFixed(0)}% (below 85% threshold), conflicting evidence: ${evidenceData.discrepancies_found.join(', ')}, high-value transaction requires analyst decision`

        const humanReviewResult = await callAIAgent(
          humanReviewMessage,
          AGENT_IDS.HUMAN_REVIEW
        )

        setState((prev) => ({ ...prev, humanReview: humanReviewResult.response }))
      }

      // Step 6: Compliance Logging
      const complianceMessage = `Log compliance event: Case DISP-2026-${Date.now()} Card Dispute, action=EVIDENCE_COLLECTED, timestamp=${new Date().toISOString()}, data_sources=[Card_Network_API, Fraud_Detection_API], regulation=Reg_E`

      const complianceResult = await callAIAgent(complianceMessage, AGENT_IDS.COMPLIANCE)

      setState((prev) => ({
        ...prev,
        compliance: complianceResult.response,
        step: 'complete',
      }))

      // Switch to dashboard view
      setActiveTab('dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setState({ step: 'idle' })
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-gray-50">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Banking Dispute Resolution</h1>
                <p className="text-xs text-gray-600">Multi-Agent Processing System</p>
              </div>
            </div>
            <Badge variant="outline" className="text-xs">
              Powered by Lyzr AI
            </Badge>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="submit" className="gap-2">
              <FileText className="h-4 w-4" />
              Submit Dispute
            </TabsTrigger>
            <TabsTrigger value="dashboard" className="gap-2">
              <Eye className="h-4 w-4" />
              Processing Dashboard
            </TabsTrigger>
          </TabsList>

          {/* Submit Dispute Tab */}
          <TabsContent value="submit" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Dispute Intake Form</CardTitle>
                <CardDescription>
                  Enter transaction details and dispute information to initiate the resolution process
                </CardDescription>
              </CardHeader>
              <CardContent>
                {error && (
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
                    <XCircle className="h-5 w-5" />
                    <span>{error}</span>
                  </div>
                )}
                <DisputeIntakeForm onSubmit={handleDisputeSubmit} loading={processing} />
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
                      <TrendingUp className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">94%</div>
                      <div className="text-xs text-muted-foreground">Success Rate</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100">
                      <Clock className="h-6 w-6 text-green-600" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">2.5 hrs</div>
                      <div className="text-xs text-muted-foreground">Avg Resolution Time</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-100">
                      <Shield className="h-6 w-6 text-purple-600" />
                    </div>
                    <div>
                      <div className="text-2xl font-bold">100%</div>
                      <div className="text-xs text-muted-foreground">Compliance Rate</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {state.step !== 'idle' && <ProcessingTimeline currentStep={state.step} />}

            {state.step === 'idle' && (
              <Card>
                <CardContent className="py-12 text-center">
                  <Info className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Active Dispute</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Submit a dispute to view the processing dashboard
                  </p>
                  <Button onClick={() => setActiveTab('submit')}>
                    <FileText className="mr-2 h-4 w-4" />
                    Submit New Dispute
                  </Button>
                </CardContent>
              </Card>
            )}

            {state.classification && (
              <div>
                <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-blue-600" />
                  Step 1: Classification Results
                </h3>
                <ClassificationResults response={state.classification} />
              </div>
            )}

            {state.coordination && (
              <div>
                <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <RefreshCw className="h-5 w-5 text-purple-600" />
                  Step 2: Case Processing Coordination
                </h3>
                <CaseCoordinationResults response={state.coordination} />
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              {state.cardDispute && (
                <div>
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-green-600" />
                    Step 3: Card Dispute Processing
                  </h3>
                  <CardDisputeDetails response={state.cardDispute} />
                </div>
              )}

              {state.evidenceAnalysis && (
                <div>
                  <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-indigo-600" />
                    Step 4: Evidence Analysis
                  </h3>
                  <EvidenceAnalysisDetails response={state.evidenceAnalysis} />
                </div>
              )}
            </div>

            {state.humanReview && (
              <div>
                <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <User className="h-5 w-5 text-orange-600" />
                  Step 5: Human Review Required
                </h3>
                <HumanReviewDetails response={state.humanReview} />
              </div>
            )}

            {state.compliance && (
              <div>
                <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                  <Shield className="h-5 w-5 text-green-600" />
                  Step 6: Compliance & Audit
                </h3>
                <ComplianceDetails response={state.compliance} />
              </div>
            )}

            {state.step === 'complete' && (
              <Card className="border-green-200 bg-green-50">
                <CardContent className="py-6">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-8 w-8 text-green-600" />
                    <div>
                      <h3 className="text-lg font-semibold text-green-900">
                        Dispute Processing Complete
                      </h3>
                      <p className="text-sm text-green-700">
                        All agents have completed their analysis. Review the results above for the
                        final resolution.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white/80 backdrop-blur-sm mt-12">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              <span>Secure Multi-Agent Banking Dispute Resolution</span>
            </div>
            <div className="flex items-center gap-4">
              <span>Regulation E/Z Compliant</span>
              <Badge variant="outline" className="text-xs">
                v1.0.0
              </Badge>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
