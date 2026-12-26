"""Baut den Kurzbefehl „An Rezept-App“ (unsigniert). Signiert wird er auf einem Mac bei GitHub Actions."""
import plistlib
import sys
import uuid

actions = []


def add(name, **parameters):
    key = str(uuid.uuid5(uuid.NAMESPACE_URL, f'rezept-app/{len(actions)}')).upper()
    actions.append({
        'WFWorkflowActionIdentifier': f'is.workflow.actions.{name}',
        'WFWorkflowActionParameters': {'UUID': key, **parameters},
    })
    return key


def output(key, name):
    return {'OutputUUID': key, 'Type': 'ActionOutput', 'OutputName': name}


def attachment(value):
    return {'Value': value, 'WFSerializationType': 'WFTextTokenAttachment'}


def text(*parts):
    """Text mit eingesetzten Werten. Jeder Wert belegt genau ein Platzhalterzeichen."""
    string, values = '', {}
    for part in parts:
        if isinstance(part, str):
            string += part
        else:
            values[f'{{{len(string)}, 1}}'] = part
            string += '\ufffc'
    return {'Value': {'string': string, 'attachmentsByRange': values}, 'WFSerializationType': 'WFTextTokenString'}


links = add('detect.link', WFInput=attachment({'Type': 'ExtensionInput'}))
link = add('gettext', WFTextActionText=text(output(links, 'URLs')))

group = str(uuid.uuid5(uuid.NAMESPACE_URL, 'rezept-app/wenn')).upper()
add('conditional', GroupingIdentifier=group, WFControlFlowMode=0, WFCondition=99,
    WFConditionalActionString='instagram.com',
    WFInput={'Type': 'Variable', 'Variable': attachment(output(link, 'Text'))})

# Instagram übergibt nur den Link. Den Text liest der Kurzbefehl vom Bildschirm, nicht bei Instagram.
add('delay', WFDelayTime=1)
shot = add('takescreenshot')
seen = add('extracttextfromimage', WFImage=attachment(output(shot, 'Screenshot')))
post = add('gettext', WFTextActionText=text('REZEPT-APP-BEITRAG ', output(link, 'Text'), '\n', output(seen, 'Text from Image')))
add('setclipboard', WFInput=attachment(output(post, 'Text')))

add('conditional', GroupingIdentifier=group, WFControlFlowMode=1)

# Base64 überträgt den Quelltext unverändert. Als Text eingesetzt, gingen die Rezeptdaten der Seite verloren.
page = add('downloadurl', WFURL=text(output(link, 'Text')), WFHTTPMethod='GET')
code = add('base64encode', WFInput=attachment(output(page, 'Contents of URL')), WFEncodeMode='Encode', WFBase64LineBreakMode='None')
source = add('gettext', WFTextActionText=text('REZEPT-APP-QUELLTEXT ', output(link, 'Text'), '\n', output(code, 'Base64 Encoded')))
add('setclipboard', WFInput=attachment(output(source, 'Text')))

add('conditional', GroupingIdentifier=group, WFControlFlowMode=2)
add('notification', WFNotificationActionTitle='Rezept kopiert',
    WFNotificationActionBody='Öffne die Rezept-App und tippe bei „Rezepte“ auf „Einfügen“.', WFNotificationActionSound=False)

with open(sys.argv[1], 'wb') as file:
    plistlib.dump({
        'WFWorkflowName': 'An Rezept-App',
        'WFWorkflowMinimumClientVersion': 900,
        'WFWorkflowMinimumClientVersionString': '900',
        'WFWorkflowClientVersion': '2605.0.5',
        'WFWorkflowIcon': {'WFWorkflowIconStartColor': 4282601983, 'WFWorkflowIconGlyphNumber': 59771},
        'WFWorkflowTypes': ['ActionExtension'],
        'WFWorkflowInputContentItemClasses': ['WFURLContentItem', 'WFStringContentItem'],
        'WFWorkflowOutputContentItemClasses': [],
        'WFWorkflowImportQuestions': [],
        'WFWorkflowHasShortcutInputVariables': True,
        'WFWorkflowHasOutputFallback': False,
        'WFWorkflowActions': actions,
    }, file, fmt=plistlib.FMT_BINARY)
