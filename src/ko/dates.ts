import moment from 'moment';
import 'moment/dist/locale/ko';
import { uiLang } from '.';

// Loading the Korean dates also switches to them, so say which one it is.
moment.locale(uiLang);
