// Настройки компании
const COMPANY = "Zepter";
const LOGO = "logo.png";
const FIRST_NUMBER = 1001;
// Вымышленный пример. parent указывает, кто пригласил партнёра; порядок строк = порядок подключения.
const DEMO = [
  { id: "1", no: "1001", name: "Елена В.", parent: null },
  { id: "2", no: "1002", name: "Наталья Р.", parent: "1" },
  { id: "3", no: "1003", name: "Виктор П.", parent: "2" },
  { id: "4", no: "1004", name: "Павел К.", parent: "1" },
  { id: "5", no: "1005", name: "Лилия Т.", parent: "2" },
  { id: "6", no: "1006", name: "Дарья Н.", parent: "4" },
  { id: "7", no: "1007", name: "Роман Г.", parent: "2" },
  { id: "8", no: "1008", name: "Ольга М.", parent: "3" }
];
