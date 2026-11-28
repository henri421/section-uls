/**
 * Entrée publique de section-uls.
 *
 * Depuis la v0.5.0, le moteur béton vit dans le paquet beton-ec2 (fiche V0, tâche T3) ; il est
 * réexporté ici tel quel, pour que les outils qui importent section-uls n'aient rien à changer.
 * Seul le format de sauvegarde de l'app (`persistence/`) reste propre à ce dépôt.
 */
export * from 'beton-ec2';


export type {
  SectionModel, NormModel, ConcreteModel, SteelModel, ActionModel, PointModel,
  GeometryModel, ReinforcementModel, BarSpecModel, RowFaceModel,
  ServiceActionModel, ServiceActionsModel,
  // Version 3 : ce qui se saisit et se sauvegarde depuis la session 14.
  ElementTypeModel, ShearModel, ShearLinksModel, RestraintModel, MeyerModel,
  // Version 4 : les verifications retenues et le referentiel de la gene.
  ChecksModel, CrackingModel, RestraintReferentialModel, CrackingModeModel,
} from './persistence/model-format';
export {
  FORMAT_VERSION, ENGINE_VERSION, SUPPORTED_FORMAT_VERSIONS,
} from './persistence/model-format';

export { parseModel, serializeModel, ModelParseError } from './persistence/parse';

export type {
  ResolvedModel, ResolvedServiceActions, ResolvedShear, ResolvedRestraint, ResolvedChecks,
} from './persistence/resolve';
export { resolveModel, resolveChecks } from './persistence/resolve';
