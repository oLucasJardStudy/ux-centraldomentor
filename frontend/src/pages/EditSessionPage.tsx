import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { sessionTopics } from '../data/mockData';
import { sessionService, mentorService } from '../services';
import { useAuth } from '../contexts/AuthContext';
import { useToastContext } from '../contexts/ToastContext';
import { 
  Calendar, 
  Clock, 
  Users, 
  Target, 
  Plus, 
  X, 
  FileText,
  Settings,
  BookOpen,
  Link as LinkIcon,
  AlertCircle,
  Sparkles,
  ArrowLeft,
  Save
} from 'lucide-react';

interface SessionForm {
  title: string;
  description: string;
  topic: string;
  scheduledAt: string;
  duration: number;
  maxParticipants: number;
  meetingLink: string;
  requirements: string[];
  objectives: string[];
}

const EditSessionPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToastContext();
  const [form, setForm] = useState<SessionForm>({
    title: '',
    description: '',
    topic: '',
    scheduledAt: '',
    duration: 60,
    maxParticipants: 20,
    meetingLink: '',
    requirements: [],
    objectives: [],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [newRequirement, setNewRequirement] = useState('');
  const [newObjective, setNewObjective] = useState('');

  // Carregar dados da sessão
  useEffect(() => {
    const fetchSession = async () => {
      if (!id) return;

      try {
        setLoading(true);
        const response = await sessionService.getById(id);
        const session = response.data;

        if (!session) {
          toast.error('Sessão não encontrada');
          navigate('/sessions');
          return;
        }

        // Verificar se o usuário é o mentor desta sessão
        const mentorsResponse = await mentorService.getAll();
        const mentor = mentorsResponse.data.find((m: any) => m.userId === user?.id);
        
        if (!mentor || mentor.id !== session.mentorId) {
          toast.error('Você não tem permissão para editar esta sessão');
          navigate(`/sessions/${id}`);
          return;
        }

        // Preencher formulário com dados da sessão
        const scheduledDate = new Date(session.scheduledAt);
        const localDate = new Date(scheduledDate.getTime() - scheduledDate.getTimezoneOffset() * 60000);
        const formattedDate = localDate.toISOString().slice(0, 16);

        setForm({
          title: session.title || '',
          description: session.description || '',
          topic: session.topic || '',
          scheduledAt: formattedDate,
          duration: session.duration || 60,
          maxParticipants: session.maxParticipants || 20,
          meetingLink: session.meetingLink || '',
          requirements: session.requirements || [],
          objectives: session.objectives || [],
        });
      } catch (error: any) {
        console.error('Erro ao carregar sessão:', error);
        toast.error('Erro ao carregar dados da sessão');
        navigate('/sessions');
      } finally {
        setLoading(false);
      }
    };

    fetchSession();
  }, [id, user, navigate, toast]);

  const handleInputChange = (field: keyof SessionForm, value: string | number) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleAddRequirement = () => {
    if (newRequirement.trim()) {
      setForm(prev => ({
        ...prev,
        requirements: [...prev.requirements, newRequirement.trim()]
      }));
      setNewRequirement('');
    }
  };

  const handleRemoveRequirement = (index: number) => {
    setForm(prev => ({
      ...prev,
      requirements: prev.requirements.filter((_, i) => i !== index)
    }));
  };

  const handleAddObjective = () => {
    if (newObjective.trim()) {
      setForm(prev => ({
        ...prev,
        objectives: [...prev.objectives, newObjective.trim()]
      }));
      setNewObjective('');
    }
  };

  const handleRemoveObjective = (index: number) => {
    setForm(prev => ({
      ...prev,
      objectives: prev.objectives.filter((_, i) => i !== index)
    }));
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!form.title.trim()) {
      newErrors.title = 'O título é obrigatório';
    }

    if (!form.description.trim()) {
      newErrors.description = 'A descrição é obrigatória';
    }

    if (!form.topic) {
      newErrors.topic = 'Selecione um tópico';
    }

    if (!form.scheduledAt) {
      newErrors.scheduledAt = 'Data e hora são obrigatórias';
    } else {
      // Validar se a data é no mínimo 6 horas no futuro
      const selectedDate = new Date(form.scheduledAt);
      const minDate = new Date();
      minDate.setHours(minDate.getHours() + 6);
      
      if (selectedDate < minDate) {
        newErrors.scheduledAt = 'A sessão deve ser agendada com no mínimo 6 horas de antecedência';
      }
    }

    if (form.meetingLink && !form.meetingLink.startsWith('http://') && !form.meetingLink.startsWith('https://')) {
      newErrors.meetingLink = 'Informe um link válido (deve começar com http:// ou https://)';
    }

    if (form.duration < 15 || form.duration > 480) {
      newErrors.duration = 'A duração deve estar entre 15 e 480 minutos';
    }

    if (form.maxParticipants < 1 || form.maxParticipants > 1000) {
      newErrors.maxParticipants = 'Número de participantes deve estar entre 1 e 1000';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm() || !id) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Atualizar sessão através da API
      const sessionData = {
        title: form.title,
        description: form.description,
        topic: form.topic,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        duration: form.duration,
        maxParticipants: form.maxParticipants,
        meetingLink: form.meetingLink,
      };

      const response = await sessionService.update(id, sessionData);

      console.log('Sessão atualizada com sucesso:', response);
      toast.success('Sessão atualizada com sucesso!');
      navigate(`/sessions/${id}`);
    } catch (error: any) {
      console.error('Erro ao atualizar sessão:', error);
      toast.error(error.response?.data?.message || 'Erro ao atualizar sessão');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '400px',
          flexDirection: 'column',
          gap: '1rem'
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '4px solid #f3f4f6',
            borderTopColor: '#f97316',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Carregando sessão...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Header Section */}
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
        padding: '0.5rem 0'
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Button
              variant="ghost"
              onClick={() => navigate(`/sessions/${id}`)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                color: '#6b7280',
                padding: '0.5rem 1rem'
              }}
            >
              <ArrowLeft size={20} />
              Voltar
            </Button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 6px rgba(249, 115, 22, 0.3)'
            }}>
              <Save size={24} style={{ color: 'white' }} />
            </div>
            <div>
              <h1 style={{
                fontSize: '2rem',
                fontWeight: '700',
                color: '#111827',
                margin: '0 0 0.25rem 0'
              }}>
                Editar Sessão
              </h1>
              <p style={{
                fontSize: '0.875rem',
                color: '#f97316',
                margin: 0,
                fontWeight: '500'
              }}>
                Atualize as informações da sua sessão de mentoria
              </p>
            </div>
          </div>
        </div>
      </header>

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gap: '2rem' }}>
          {/* Informações Básicas */}
          <Card style={{ padding: '2rem' }}>
            <div style={{ marginBottom: '1.5rem' }}>
              <h2 style={{
                fontSize: '1.5rem',
                fontWeight: '600',
                color: '#111827',
                marginBottom: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <BookOpen size={24} style={{ color: '#f97316' }} />
                Informações Básicas
              </h2>
              <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                Preencha os dados principais da sessão
              </p>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem' }}>
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Título da Sessão *
                </label>
                <Input
                  value={form.title}
                  onChange={(e) => handleInputChange('title', e.target.value)}
                  placeholder="Ex: Desenvolvimento de Liderança"
                  error={errors.title}
                />
              </div>

              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Descrição *
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Descreva o conteúdo e objetivos da sessão..."
                  rows={6}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: errors.description ? '2px solid #ef4444' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
                {errors.description && (
                  <p style={{ color: '#ef4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                    {errors.description}
                  </p>
                )}
              </div>

              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Tópico *
                </label>
                <select
                  value={form.topic}
                  onChange={(e) => handleInputChange('topic', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: errors.topic ? '2px solid #ef4444' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '0.875rem',
                    fontFamily: 'inherit'
                  }}
                >
                  <option value="">Selecione um tópico</option>
                  {sessionTopics.map((topic) => (
                    <option key={topic} value={topic}>
                      {topic}
                    </option>
                  ))}
                </select>
                {errors.topic && (
                  <p style={{ color: '#ef4444', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                    {errors.topic}
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Data e Horário */}
          <Card style={{ padding: '2rem' }}>
            <div style={{ marginBottom: '1.5rem' }}>
              <h2 style={{
                fontSize: '1.5rem',
                fontWeight: '600',
                color: '#111827',
                marginBottom: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <Calendar size={24} style={{ color: '#f97316' }} />
                Data e Horário
              </h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Data e Hora *
                </label>
                <Input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => handleInputChange('scheduledAt', e.target.value)}
                  error={errors.scheduledAt}
                />
              </div>

              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Duração (minutos) *
                </label>
                <Input
                  type="number"
                  value={form.duration}
                  onChange={(e) => handleInputChange('duration', parseInt(e.target.value) || 60)}
                  min={15}
                  max={480}
                  error={errors.duration}
                />
              </div>
            </div>
          </Card>

          {/* Configurações */}
          <Card style={{ padding: '2rem' }}>
            <div style={{ marginBottom: '1.5rem' }}>
              <h2 style={{
                fontSize: '1.5rem',
                fontWeight: '600',
                color: '#111827',
                marginBottom: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <Settings size={24} style={{ color: '#f97316' }} />
                Configurações
              </h2>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem' }}>
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Número Máximo de Participantes
                </label>
                <Input
                  type="number"
                  value={form.maxParticipants}
                  onChange={(e) => handleInputChange('maxParticipants', parseInt(e.target.value) || 20)}
                  min={1}
                  max={1000}
                  error={errors.maxParticipants}
                />
              </div>

              <div>
                <label style={{
                  display: 'block',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  color: '#374151',
                  marginBottom: '0.5rem'
                }}>
                  Link da Reunião
                </label>
                <Input
                  type="url"
                  value={form.meetingLink}
                  onChange={(e) => handleInputChange('meetingLink', e.target.value)}
                  placeholder="https://meet.google.com/..."
                  error={errors.meetingLink}
                />
              </div>
            </div>
          </Card>

          {/* Botões de Ação */}
          <div style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '1rem',
            paddingTop: '1rem'
          }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(`/sessions/${id}`)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Salvando...' : 'Salvar Alterações'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default EditSessionPage;

